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
- Move a card only when the user asks or a rule in the current repository says so.
- Remove a card only when the user asks for that card to be deleted.
- Keep notes short: what changed, the commit and what is left.
- If a command is refused, fix the arguments. Do not work around it.
