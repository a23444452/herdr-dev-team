# herdr-dev-team

English | [繁體中文](README.zh-TW.md)

A dev-team panel for [Herdr](https://herdr.dev): every coding agent you started with a role (lead, reviewer, worker, scout, or any role you name) in one list, with its space and status. Click to go to it; right-click to park it in the background.

![herdr-dev-team](preview.png)

- **Sidebar block** (`compact`): agents grouped by space — a line per space (name and count), then one row per agent (status dot, role, status). Click the "Dev team" header to fold it, or a space's line to fold just that space; folded, either shows how many need you or are working. The block grows and shrinks with its rows.
- **Dialog**: "Dev team" in the command palette. The same grouping by space, and the same folded spaces; one row per agent with its terminal address, name and status, and Go / Park / Open tab buttons.
- **Right-click** any row for Go (or Open tab) and Park.
- A terminal with a pane is focused; one in the background gets a tab first.

To put an agent away, use **Park**, not the tab's close button: closing a tab in Herdr ends the terminal in it.

Pairs well with [herdr-agent-tokens](https://github.com/a23444452/herdr-agent-tokens): Grok, Kimi and Antigravity token usage (today, 7 and 30 days) in a Herdr block.

## How agents get a role

The panel lists live terminals labelled `dev-role=<role>`. Start agents with `bin/herdr-dev` and they label themselves:

```sh
herdr-dev lead claude
herdr-dev reviewer codex --no-daemon
herdr-dev designer some-other-cli --flag
```

`herdr-dev` reads `HC_TERMINAL_ID` (set by Herdr in every terminal), runs `hc label <that terminal> dev-role=<role>`, then replaces itself with the program (`exec`), arguments passed through unchanged and `HERDR_DEV_ROLE=<role>` added to its environment. The label belongs to the terminal, so start the agent this way each time and it is back on the list after a restart. If `hc` is missing or fails it prints one warning and starts the program anyway. Roles are 1–32 characters of `a-z`, `0-9`, `-`, `_`, starting with a letter; `lead`, `reviewer`, `worker` and `scout` sort first, other roles after them alphabetically.

An agent's own instructions can use `HERDR_DEV_ROLE` to apply team rules only when it was started as a team member, for example in `~/.claude/CLAUDE.md` or `~/.codex/AGENTS.md`:

```md
If the environment variable HERDR_DEV_ROLE is set, you are that role on the dev team:
read ~/.config/herdr-dev-team/TEAM.md before starting and follow it. Otherwise ignore this section.
```

Start Codex with `--no-daemon`. By default it runs commands through a shared background server, whose environment has neither `HERDR_DEV_ROLE` nor `HC_TERMINAL_ID`, so the agent can't tell its role or its terminal.

For a terminal that is already running: `hc label <terminal> dev-role=<role>` (addresses from `hc ls`). To take one off the list: `hc label <terminal> dev-role=`.

### Shortcuts

Give each agent you use a shell alias, so starting it with its role is one word. For zsh, add to `~/.zshrc` (bash: `~/.bashrc`):

```sh
# herdr-dev-team: start agents with a dev-role label
alias claude-lead='herdr-dev lead claude'
alias codex-reviewer='herdr-dev reviewer codex --no-daemon'
alias kimi-worker='herdr-dev worker ~/.kimi-code/bin/kimi'
alias grok-scout='herdr-dev scout grok'
alias agy-analyst='herdr-dev analyst agy'   # Antigravity CLI (Gemini)
```

Then, in a terminal tab of any space, type `claude-lead` (arguments pass through: `claude-lead --resume`). Name the aliases and roles after your own team; use the full path for a CLI that isn't on your `PATH`. Terminals that were already open need `source ~/.zshrc` first.

## Install

From a clone of this repo:

1. The mod. Don't overwrite an existing `dev-team`:

   ```sh
   dest=~/.config/herdr-app/mods/dev-team
   if [ -e "$dest" ] || [ -L "$dest" ]; then
     echo "$dest exists; not installed" >&2
   else
     cp -R mods/dev-team "$dest" && herdr-app check "$dest"
   fi
   ```

2. The launcher, on your `PATH` (needs Python 3.9 or later):

   ```sh
   mkdir -p ~/.local/bin
   link=~/.local/bin/herdr-dev
   if [ -e "$link" ] || [ -L "$link" ]; then
     echo "$link exists; not linked" >&2
   else
     ln -s "$PWD/bin/herdr-dev" "$link"
   fi
   command -v herdr-dev || echo "add ~/.local/bin to your PATH" >&2
   ```

3. Optional, the sidebar block: in your own layout (`layouts/<name>.json`; clone a shipped layout first, Herdr's own are read-only), add to a column, for example under the spaces list:

   ```json
   { "id": "dev-team", "type": "block", "content": { "mod": "dev-team", "props": { "compact": true } } }
   ```

   The mod resizes the block with `layout.resize`. If you give it another `id`, pass the same id as `"block"` in `props`.

No keys are added; open the dialog from the command palette or bind `mod.open:dev-team` in `keys.json`.

## What it touches

- The mod reads Herdr's own terminal, pane and space lists and runs only Herdr commands: `pane.focus`, `terminal.keep {place: "tab"}`, `terminal.park` and `layout.resize`. It keeps its fold state in the shared values `dev-team.folded` and `dev-team.space-folds`. No network, no programs, no files.
- `herdr-dev` runs `hc label` on its own terminal and then your program, with `HERDR_DEV_ROLE` set. Standard library only; no network.

## Remove

Remove the sidebar block from your layout, delete `~/.config/herdr-app/mods/dev-team/` and the `~/.local/bin/herdr-dev` link. Labels can stay; they do nothing without the panel.

## Test

```sh
python3 -m unittest discover -s tests
herdr-app check mods/dev-team
```

## License

[MIT](LICENSE).
