# dandori

A personal kanban board stored as plain JSON in a Git repository: a Node 20+ CLI (`bin/dandori.js`), a local web board served by `dandori open`, and the `dandori` skill for agents.
No runtime dependencies; Playwright is the only dev dependency.

## Check

- Quick: `npm test` (unit tests with `node --test`, about 2 s).
- Full: `npm ci && npm run test:e2e` (Playwright on Chromium, about 20 s). CI runs both.

Both suites create their boards with `mkdtemp` and start servers on `port: 0`, so they are safe to run while the real board is up.

## Rules

- **Never touch the real board while developing.** The default data dir comes from `--data`, then `DANDORI_DATA`, then `~/.config/dandori/config.json`, which points to the real board. Any CLI or server run without `--data` reads and writes it. For manual tests: `dir="$(mktemp -d)/board"; dandori init "$dir"`, then pass `--data "$dir"` to every command.
- **Writes are committed and pushed.** Against a board with a Git upstream, every write made through the CLI or the server runs `git add` on the data folders, commits and pushes. Use `--no-sync` whenever a manual test points at a board with a remote.
- **Never read or hand-edit the board's JSON.** A hand edit skips validation, and the next CLI or server write stages the whole data folders, so the broken file is committed and pushed with it. Change cards only through `dandori` commands.
- **This checkout is the live install.** `~/.local/bin/dandori` and `~/.claude/skills/dandori` are symlinks into this folder, so an uncommitted change takes effect at once for the CLI and for every Claude session. Run the full check before leaving the tree in a changed state.
- **A broken push breaks the board.** `dandori.service` runs `git pull --ff-only` on this checkout before starting `dandori open` on `:4720`. Only push when both suites pass.

## Gotchas

- The running service keeps the `src/` code it started with; only `web/` is read from disk on each request. After changing `src/`, restart it with `systemctl --user restart dandori` to see the change on `:4720`. A change to `web/` shows up live on the real board.
- `skills/dandori/SKILL.md` is the live skill, not a template. Changing it changes how every agent uses the board.
- `dandori sync` pulls and pushes; it is never a read-only refresh.
- Tests that exercise sync build a bare remote in the temp dir and set a local Git identity, because a board commit fails without `user.name`.
- Playwright uses `CHROMIUM_PATH` when set, otherwise its own downloaded Chromium.
