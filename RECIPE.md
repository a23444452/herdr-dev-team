# herdr-dev-team

A panel that lists the coding agents you gave a role, across all spaces, with their space and status, and a launcher that gives an agent its role as it starts.

![herdr-dev-team](preview.png)

## What you see

- **Sidebar block** (`props: {compact: true}`), on the `chrome` background, 13px text, 8px side padding:
  - A 26px header row: a ▾ / ▸ chevron (10px wide), "Dev team" in an 11.5px `dim` label; when folded, a summary at the end ("2 needs you", "1 working", or the count). Hover: `hover` background, `foreground` text.
  - Agents grouped by space: per space a 26px line, 10px left padding, 7px radius: a ▾ / ▸ chevron (10px wide), the 11px `muted` name (truncated) and the count in `dim` (a summary like the header's when folded); hover: `hover` background; under it one 26px row per agent, 18px extra left padding, 7px radius: a 7px status dot, the role, the status word (11px, `dim`) at the end. Hover: `hover` background.
  - With no agents: "No dev-role terminals" in 12px `dim`.
- **Dialog** (`mod.json` overlay, 680px wide, `surface` background, 12px padding): "Dev team" title and a Close button; agents grouped by space: a 12px `muted` line per space (▾ / ▸ chevron, name, then the count in `dim`, or a summary when folded; hover: `foreground` text), then one row per agent: 8px status dot, role (80px, semibold), terminal address (44px, `muted`), "name · status" (`dim`), then Go and Park buttons, or Open tab when the terminal has no pane. A hint line at the bottom.
- **Right-click popup** (220×120): "role · space · address" in 11.5px `dim`, then "Go" (or "Open tab") and "Park" when the terminal has a pane.

Status dot colours are the theme's `working`, `blocked`, `done`, `idle`, else `unknown`. Status words: working, needs you, done, idle.

## How it behaves

- Lists live terminals whose `dev-role` label is non-empty, from every space and machine. Order: `lead`, `reviewer`, `worker`, `scout`, then other roles alphabetically, then by address.
- Space: the `herdr.space` label is local to the terminal's machine, so for a remote terminal (address `machine/tN`) it gets the `machine/` prefix before it is looked up in `spaces()`. Its name, else the first part of the `where` label (`"<space> / <tab>"`), which background terminals also have.
- Grouping: by space id, or by machine and name when there is none (so same-named spaces on two machines stay apart). Groups follow the order of `spaces()`; unknown ones go last, by name. Within a group, the role order above.
- Click a row (sidebar) or Go (dialog): `pane.focus {terminal}` when a pane shows it, else `terminal.keep {terminal, place: "tab"}`.
- Park: `terminal.park {terminal}`. Open tab: `terminal.keep {terminal, place: "tab"}`.
- Clicking the header toggles the shared boolean `dev-team.folded` (kept across restarts).
- Clicking a space's line (block or dialog) toggles that group's key in the shared object `dev-team.space-folds` (`{<group key>: true}`, kept across restarts, shared by the block and the dialog). A folded space keeps its line and hides its rows.
- The sidebar copy runs `layout.resize {id: props.block ?? "dev-team", px}` with px = 26 × (1 header + space lines + rows of unfolded spaces, or just the header when folded) + 8, on start, on fold, and every 3 seconds when the count changes.
- No keys.

## Built from

- `mods/dev-team/main.js`, `mod.json` (`place: "none"`, dialog overlay, a palette entry "Dev team" → `mod.open {name: "dev-team"}`).
- Herdr functions: `terminals()`, `panes()`, `spaces()`, `run()`, `theme()`, `props()`, `shared()`, `setShared()`, `openOverlay()`, `closeOverlay()`, `checking()`.
- `bin/herdr-dev`: Python 3.9+, standard library. Validates the role (`[a-z][a-z0-9_-]{0,31}`), refuses a `NAME=value` program, reads `HC_TERMINAL_ID` (`[A-Za-z0-9_.][A-Za-z0-9_./-]{0,63}`, so `machine/t7` works), runs `<hc from PATH> label <id> dev-role=<role>`, then `os.execvpe` the program with its arguments unchanged and its environment plus `HERDR_DEV_ROLE=<role>` (a new dict; the launcher's own environment is not changed).

## Watch out

- The right-click popup is the same mod opened with `props.menu`; its copy must not start the resize loop.
- `layout.resize` needs the block's id; a block with another id must pass it as `props.block`.
- Labels live on terminals: an agent restarted without `herdr-dev` drops off the list.
- Don't close an agent's tab to hide it: Herdr ends the terminal. Park it.

## Done when

- `herdr-app check mods/dev-team` passes and `python3 -m unittest discover -s tests` passes.
- An agent started with `herdr-dev lead <program>` appears in the sidebar block and the dialog with its space and status; clicking it focuses it, Park puts it in the background and clicking again gives it a tab.
- Folding the header shrinks the block to one row with a summary; unfolding restores it, also after a restart.
- Folding a space hides its rows in the block and the dialog, shows a summary on its line and shrinks the block by those rows; it stays folded after a restart.
- A role other than the four known ones is listed after them.
- `herdr-dev lead sh -c 'echo $HERDR_DEV_ROLE'` prints `lead`.
