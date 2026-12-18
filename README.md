<p align="center"><img src="assets/logo.svg" alt="Dandori logo" width="140"></p>

# Dandori

A personal kanban board stored as plain JSON in your own private Git repository, made to be used by you and by coding agents.

*Dandori* (段取り) is Japanese for arranging the steps of a job before starting it.

- **Your data stays yours.** This repository only has the code. Your cards live in a private repository that you control.
- **All your projects in one place.** Each project has its own key (`WEB-12`), and cards can have an epic, an owner, dependencies and a version.
- **Cheap for agents.** The CLI prints one line per card, so an agent does not need to load the whole board to change one thing.
- **Safe to automate.** Unknown cards, statuses and fields are refused, and every change is one commit that you can revert.

![The board with the example project](assets/board.png)

## Set up your own

You need Git and Node.js 20 or newer, on Linux or macOS.

1. Create an empty **private** repository for your data, for example `dandori`.
2. Get the code and create your board:

   ```bash
   git clone https://github.com/dandori-board/dandori-board
   dandori-board/bin/dandori.js init dandori
   ```

3. Replace the example project with your own, in `dandori/board.json` or later in *Settings*.
4. Push it to your private repository:

   ```bash
   cd dandori
   git init -b main && git add . && git commit -m "Start my board"
   git remote add origin git@github.com:YOU/dandori.git
   git push -u origin main
   ```

5. Install the command and the Claude Code skill, pointing at your data:

   ```bash
   ../dandori-board/install.sh .
   ```

6. Open the board with `dandori open`, or with the Dandori shortcut in your Linux applications menu.

To update Dandori later, run `git pull` inside `dandori-board`.

## The board

`dandori open` starts a small server that only your computer can reach, and opens the board in the browser.

- Drag cards between columns or inside one to choose their order, or press `1` to `5` on a selected card.
- `C` creates a card in one line: `website: Add dark mode !high #feature @claude ~launch >WEB-2`.
- `Ctrl K` finds any card or project, `/` filters, and the right button opens the card menu.
- Click a card to edit it. Fields are saved when you leave them.
- *Epics* shows the progress of each goal, with its cards in steps that follow their dependencies.
- *Settings* edits the projects, columns, types, owners, pictures and rules.
- Cards can be deleted from their menu, with undo.
- *Finished* groups the cards by version and copies a changelog.

Changes are saved to the files at once, then committed and pushed together a few seconds later. Changes made by the CLI or by an agent show up by themselves.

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
| `assets/` | Optional images for projects and owners |

In `board.json`, `language` can be `en` or `pt-BR`. A project can have a `"logo": "website.png"`, and `"avatars": { "Me": "me.png" }` sets the pictures of the owners. Both look inside `assets/`. Everything in this file can also be changed in *Settings*.

The last column always means done. `dandori check` looks for problems in the data.

## License

[MIT](LICENSE)
