<p align="center"><img src="assets/logo.svg" alt="Dandori logo" width="140"></p>

# Dandori

A personal kanban board stored as plain JSON in your own private Git repository, made to be used by you and by coding agents.

*Dandori* (段取り) is Japanese for arranging the steps of a job before starting it.

- **Your data stays yours.** This repository only has the code. Your cards live in a private repository that you control.
- **All your projects in one place.** Each project has its own key (`WEB-12`), and cards can have an epic, an owner, dependencies and a version.
- **Cheap for agents.** The CLI prints one line per card, so an agent does not need to load the whole board to change one thing.
- **Safe to automate.** Unknown cards, statuses and fields are refused, and every change is one commit that you can revert.

> **Status:** the CLI and the Claude Code skill work. The web board is in development.

## Set up your own

You need Git and Node.js 20 or newer, on Linux or macOS.

1. Create an empty **private** repository for your data, for example `dandori-data`.
2. Get the code and create your board:

   ```bash
   git clone https://github.com/dandori-board/dandori
   dandori/bin/dandori.js init dandori-data
   ```

3. Edit `dandori-data/board.json` with your projects, columns and owners, and replace the example cards.
4. Push it to your private repository:

   ```bash
   cd dandori-data
   git init -b main && git add . && git commit -m "Start my board"
   git remote add origin git@github.com:YOU/dandori-data.git
   git push -u origin main
   ```

5. Install the command and the Claude Code skill, pointing at your data:

   ```bash
   ../dandori/install.sh .
   ```

To update Dandori later, run `git pull` inside `dandori`.

## Commands

```bash
dandori list web                                  # open cards of a project
dandori show WEB-12                               # one card and its last notes
dandori add web "Add dark mode" --type feature --priority high
dandori move WEB-12 done --version 1.4.0
dandori set WEB-12 owner=Claude dependsOn=WEB-9
dandori impede WEB-12 "waiting for the API"
```

Commands that write pull first, then commit and push. Use `--no-sync` to skip Git. Run `dandori --help` for the full list.

## Data format

| File | Content |
| --- | --- |
| `board.json` | Columns, card types, priorities, owners and projects |
| `projects/<id>.json` | Open cards of a project, and the last number used |
| `done/<id>.json` | Finished cards of a project |

The last column always means done. `dandori check` looks for problems in the data.

## License

[MIT](LICENSE)
