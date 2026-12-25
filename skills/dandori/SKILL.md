---
name: dandori
description: Read and update the user's kanban board with the dandori CLI. Use when the user mentions the board, a card key such as WEB-12, or wants to log, plan, start, finish or prioritise work on a project.
---

# Dandori

The board is plain JSON in a Git repository. Always go through the `dandori` command: it validates, commits and pushes.

Read in one call. A project is its id or key, in any case:

```bash
dandori list website        # open cards, one line each
dandori show WEB-12         # notes and the last 3 log entries
```

`list` and `show` read the local copy only. Run `dandori sync` once before the first read of a session, or when another machine may have changed the board: it pulls and also pushes, so it is not a read-only refresh, and it fails offline. Writes already pull first.

`list` also takes `--status S`, `--owner O`, `--type T`, `--epic E`, `--search TEXT` and `--done`, and works without a project. `show` takes `--full`.

Write:

```bash
dandori add website "Add dark mode" --type feature --priority high --status todo --owner Claude --epic launch --depends-on WEB-9 --notes "..."
dandori move WEB-12 review --note "Commit abc123. Left: test on a phone."
dandori move WEB-12 done --version 1.4.0
dandori set WEB-12 priority=low owner=Claude dependsOn=WEB-9
dandori note WEB-12 "..."
dandori impede WEB-12 "waiting for the API"
dandori resolve WEB-12
dandori order WEB-12 --before WEB-9         # or --first, --last
dandori remove WEB-12
```

Rules:

- Never read or edit the JSON files directly. They are large and the CLI keeps them consistent.
- Do not run `--help` or `projects` first. A refused command prints the valid values.
- Look for an existing card (`dandori list website --search TEXT`) before adding one.
- Move a card only when the user asks, or when the QA flow below or the user's or repository's instructions say so.
- Remove a card only when the user asks for that card to be deleted.
- Keep notes short: what changed, the commit and what is left. QA cards are the exception: they carry the full test script.
- `set` replaces the whole field. For `notes` and `dependsOn`, run `dandori show WEB-12 --json` right before and pass the old content plus the new (`dependsOn` as `WEB-9,WEB-10`). Plain `show` hides dependencies that are already done.
- If a command is refused, fix the arguments. Do not work around it.

## QA flow

Only for boards with the `qa-queue` and `qa` columns. `review` is the agent's own review and testing. The two QA columns hold only what the user tests in person, grouped in one card per batch.

When a card in `review` is implemented, reviewed and tested by the agent:

- **The user does not need to check it:** move it to `done`.
- **The user should check it:** add its test to the project's QA card, then move it to `done` with a note naming the QA card.

The user should check it when any of these is true. When in doubt, add it.

- The agent cannot validate it: physical device, real account, the user's real data, look and feel.
- The agent tested it, but a mistake would be costly: data loss, backup, migration, money, login, keys, publishing, app updates, or a large change to a screen or flow in daily use.
- The user asked to check it.

The QA card:

- Use the project's card in `qa-queue`. If there is none, create it: `dandori add website "QA Website: <main topics>" --type task --status qa-queue --depends-on WEB-12 --notes "..."`.
- Add each card to `dependsOn` and write its test in `notes`, in the language of the board. A card does not leave `review` before its test is written.
- A card in `qa` is being tested: do not add new work to it. Start another one in `qa-queue`.
- Work that could lose data gets a QA card of its own.

Write each test so the user can resume weeks later from the card alone, without the terminal or this conversation:

```
Where: build or version, device, where to get it
Setup: what to prepare first

[ ] WEB-12: short name of the test
    Changed: what is different for the user
    Steps: 1. ... 2. ...
    Expected: what must happen
    Agent tested: what was covered and how
    Left for you: what only the user can confirm
```

Steps are actions in the app, with screen and button names. If a test needs a command or a build, prepare it and write where it is. Never write passwords, tokens or keys in a card.

Running it:

- The user starts the batch: move the card to `qa`.
- Record each result in `notes` as it comes: `[ok]`, or `[failed: WEB-20]` with what happened.
- A failure becomes a new bug card, added to the QA card's `dependsOn`. The original card stays in `done`. When the bug is fixed, its retest goes back to the same QA card as `[ ]`.
- Move the QA card to `done` only when every test is `[ok]` or the user drops it. The board does not enforce this.
