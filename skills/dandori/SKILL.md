---
name: dandori
description: Read and update the user's kanban board with the dandori CLI. Use when the user mentions the board, a card key such as WEB-12, or wants to log, plan, start, finish or prioritise work on a project.
---

# Dandori

The board is plain JSON in a Git repository. Always go through the `dandori` command: it validates, commits and pushes.

1. Start with `dandori sync`, then `dandori list <project>` (one line per open card).
2. Open a card only when you need it: `dandori show KEY`. Use `--full` only if the last 3 log entries are not enough.
3. Write with `add`, `move`, `set`, `note`, `impede` and `resolve`. Run `dandori --help` for the options.

Rules:

- Never read or edit the JSON files directly. They are large and the CLI keeps them consistent.
- Look for an existing card (`dandori list <project> --search TEXT`) before adding one.
- Move a card only when the user asks or a rule in the current repository says so.
- Keep notes short: what changed, the commit and what is left.
- If a command is refused, read the message and fix the arguments. Do not work around it.
