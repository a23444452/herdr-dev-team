import importlib.machinery
import importlib.util
import os
import stat
import subprocess
import unittest
from pathlib import Path
from unittest import mock

LAUNCHER = Path(__file__).resolve().parents[1] / "bin" / "herdr-dev"
HC = "/opt/herdr/bin/hc"


def load_launcher():
    loader = importlib.machinery.SourceFileLoader("herdr_dev", str(LAUNCHER))
    spec = importlib.util.spec_from_loader(loader.name, loader)
    module = importlib.util.module_from_spec(spec)
    loader.exec_module(module)
    return module


class FakeHc:
    """Stands in for hc and execvpe: records calls, answers `hc label` with label_code."""

    def __init__(self, label_code=0):
        self.label_code = label_code
        self.runs = []
        self.execs = []
        self.envs = []

    def run(self, argv, **_kwargs):
        self.runs.append(argv)
        return subprocess.CompletedProcess(argv, self.label_code)

    def execvpe(self, file, args, env):
        self.execs.append((file, args))
        self.envs.append(env)


class HerdrDevTest(unittest.TestCase):
    def setUp(self):
        self.launcher = load_launcher()
        self.fake = FakeHc()
        self.env = mock.patch.dict(os.environ, {"HC_TERMINAL_ID": "t3"})
        self.env.start()
        self.addCleanup(self.env.stop)
        for target, value in [
            ("shutil.which", lambda name: HC if name == "hc" else None),
            ("subprocess.run", self.fake.run),
            ("os.execvpe", self.fake.execvpe),
        ]:
            patcher = mock.patch.object(
                getattr(self.launcher, target.split(".")[0]), target.split(".")[1], value
            )
            patcher.start()
            self.addCleanup(patcher.stop)
        self.stderr = mock.patch("sys.stderr", new_callable=lambda: _Buffer())
        self.err = self.stderr.start()
        self.addCleanup(self.stderr.stop)

    def test_is_executable(self):
        self.assertTrue(stat.S_IMODE(LAUNCHER.stat().st_mode) & stat.S_IXUSR)

    def test_labels_own_terminal_then_execs_program_with_its_arguments(self):
        self.launcher.main(["lead", "claude", "--resume", "x y"])
        self.assertEqual(self.fake.runs, [[HC, "label", "t3", "dev-role=lead"]])
        self.assertEqual(self.fake.execs, [("claude", ["claude", "--resume", "x y"])])

    def test_program_gets_its_role_in_herdr_dev_role(self):
        os.environ["HERDR_DEV_ROLE"] = "old"
        self.launcher.main(["reviewer", "codex"])
        env = self.fake.envs[0]
        self.assertEqual(env["HERDR_DEV_ROLE"], "reviewer")
        self.assertEqual(env["HC_TERMINAL_ID"], "t3")
        self.assertEqual(env["PATH"], os.environ["PATH"])
        self.assertEqual(os.environ["HERDR_DEV_ROLE"], "old")

    def test_any_simple_role_name_is_accepted(self):
        for role in ["lead", "reviewer", "worker", "scout", "designer", "qa-2", "db_admin"]:
            self.fake.runs.clear()
            self.launcher.main([role, "true"])
            self.assertEqual(self.fake.runs, [[HC, "label", "t3", f"dev-role={role}"]])

    def test_remote_terminal_id_is_accepted(self):
        os.environ["HC_TERMINAL_ID"] = "laptop/t16"
        self.launcher.main(["worker", "kimi"])
        self.assertEqual(self.fake.runs, [[HC, "label", "laptop/t16", "dev-role=worker"]])

    def test_bad_arguments_are_rejected_before_calling_hc(self):
        cases = [
            [],
            ["lead"],
            ["lead", ""],
            ["Lead", "claude"],
            ["-lead", "claude"],
            ["lead=x", "claude"],
            ["a" * 33, "claude"],
            ["lead", "FOO=bar"],
        ]
        for argv in cases:
            with self.subTest(argv=argv):
                self.err.clear()
                self.assertEqual(self.launcher.main(argv), 1)
                self.assertEqual(self.fake.runs, [])
                self.assertEqual(self.fake.execs, [])
                self.assertEqual(len(self.err.lines()), 1)

    def test_missing_or_unsafe_terminal_id_is_rejected(self):
        for value in [None, "", "t3 x", "t3;rm", "-t3", "a" * 65]:
            with self.subTest(value=value):
                self.err.clear()
                if value is None:
                    os.environ.pop("HC_TERMINAL_ID", None)
                else:
                    os.environ["HC_TERMINAL_ID"] = value
                self.assertEqual(self.launcher.main(["lead", "claude"]), 1)
                self.assertEqual(self.fake.runs, [])
                self.assertEqual(self.fake.execs, [])
                self.assertEqual(len(self.err.lines()), 1)

    def test_label_failure_warns_and_still_starts_program(self):
        self.fake.label_code = 2
        self.launcher.main(["reviewer", "codex"])
        self.assertEqual(self.fake.execs, [("codex", ["codex"])])
        self.assertEqual(len(self.err.lines()), 1)

    def test_hc_not_on_path_warns_and_still_starts_program(self):
        with mock.patch.object(self.launcher.shutil, "which", lambda _name: None):
            self.launcher.main(["worker", "kimi"])
        self.assertEqual(self.fake.runs, [])
        self.assertEqual(self.fake.execs, [("kimi", ["kimi"])])
        self.assertEqual(len(self.err.lines()), 1)

    def test_hc_that_cannot_run_warns_and_still_starts_program(self):
        def broken(_argv, **_kwargs):
            raise OSError("not found")

        with mock.patch.object(self.launcher.subprocess, "run", broken):
            self.launcher.main(["worker", "kimi"])
        self.assertEqual(self.fake.execs, [("kimi", ["kimi"])])
        self.assertEqual(len(self.err.lines()), 1)

    def test_program_that_cannot_start_returns_127(self):
        def fail(_file, _args, _env):
            raise OSError("not found")

        with mock.patch.object(self.launcher.os, "execvpe", fail):
            self.assertEqual(self.launcher.main(["lead", "no-such-program"]), 127)
        self.assertEqual(len(self.err.lines()), 1)


class _Buffer:
    def __init__(self):
        self.text = ""

    def write(self, s):
        self.text += s

    def flush(self):
        pass

    def clear(self):
        self.text = ""

    def lines(self):
        return self.text.splitlines()


if __name__ == "__main__":
    unittest.main()

