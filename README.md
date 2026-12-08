# Fountain Nib

Fountain screenwriting inside Obsidian. Script notes get a screenplay look while
you write, and the PDF is the finished script. There are no panels, toolbars, or
always-visible export buttons.

What it does and why: [docs/DESIGN.md](docs/DESIGN.md).

> **Status: early development (build step 5 of 5).** Script notes get full
> screenplay styling in the editor and in reading view, export to PDF with a
> title page, and a synonym lookup.

## Writing a script

Put a Markdown note in a folder named `Scripts` (or `Script`, `Screenplay`,
`Screenplays`; any depth, any case) and write in
[Fountain](https://fountain.io/syntax). To keep an outline or research note in
a script folder without script styling, add `fountain: false` to its
properties.

```
INT. KITCHEN - NIGHT

Mara slams the drawer.

MARA
(quietly)
Where is it?

CUT TO:
```

## Title page and PDF

Write a Fountain title page at the top of the script, ending with a blank
line:

```
Title: The Drawer
Credit: Written by
Author: Mike
Draft date: 2026-12-07
Contact:
    you@example.com

INT. KITCHEN - NIGHT
```

Or add the same fields as properties (frontmatter). Any you leave out are left
off the page, and the note's name is used if there is no `title`:

```yaml
---
title: The Drawer
credit: Written by
author: Mike
draft_date: 2026-12-07
contact: |
  you@example.com
---
```

Run **Export to PDF** from the command palette (bind a hotkey if
you like) or from the note's right-click / "…" menu. The PDF is saved next to
the note as `<note name> <date>.pdf` and opens right away. Exporting again
the same day adds ` (2)`, ` (3)`, and so on, so nothing is overwritten.

## Synonyms

Bind a hotkey to **Show synonyms**. In a script note, it looks up the word at
the cursor (or a selected phrase of up to four words) and opens a menu of
words grouped as **Verbs**, **Nouns**, **Adjectives**, and **Adverbs**. Pick
one with the arrow keys and Enter to replace the word; its capitalization is
kept (`WALKED` → `STROLLED`). For an action-line verb like "peers", the verbs
come first and already end in -s (`stares`, `gazes`).

On a phone, add **Show synonyms** to the toolbar above the keyboard
(**Settings → Mobile**), or run it from the command palette.

**This is the plugin's only network use.** Each lookup sends the word or
phrase being looked up, and nothing else from your note, to the free
[Datamuse API](https://www.datamuse.com/api/) (`api.datamuse.com`). It
happens only when you run the command, and each word is sent at most once
per session. A word ending in -s is also sent as its base form ("peers" also
sends "peer" and "to peer"). Lookups need an internet connection.

## Install (manual)

1. Build the plugin (see [Development](#development)). The result is
   `dist/fountain-nib/`, which holds `main.js`, `manifest.json`, and
   `styles.css`.
2. Copy that folder into your vault at `.obsidian/plugins/fountain-nib/`.
3. In Obsidian, open **Settings → Community plugins**, reload the list, and
   turn on **Fountain Nib**.

To update, rebuild, copy the folder again, and toggle the plugin off and on.

To have every build copy the plugin into your vaults, copy `.env.example` to
`.env` and list each vault's `.obsidian/plugins/fountain-nib` folder in
`OBSIDIAN_PLUGIN_DIRS`, one per line. Each must be a real folder, not a
symbolic link: iCloud does not sync links, so a linked plugin never reaches
your phone. With a synced vault, the phone picks up the new build after it
syncs and Obsidian is restarted.

## Development

Requires Node 24 (pinned in `.nvmrc`; run `nvm use`).

```sh
npm install
npm run dev     # rebuild dist/fountain-nib/ on every change
npm run check   # format check, lint, typecheck, tests, production build
                # (does not copy into your vaults)
```

Individual scripts: `build`, `typecheck`, `lint`, `format`, `test`,
`test:watch`. CI runs `npm run check` on every push and pull request.

### Conventions

- Pure logic lives in `src/fountain/`, `src/export/`, and `src/synonyms/` and has unit tests. Obsidian and
  CodeMirror code only connects the pieces. The code layout is in
  [docs/DESIGN.md](docs/DESIGN.md#architecture).
- No comments in code; the reasons behind decisions go in `docs/DESIGN.md`.
- When behavior changes, update `docs/DESIGN.md` in the same commit.

## License

[MIT](LICENSE). The bundled Courier Prime font is under the SIL Open Font
License ([assets/fonts/OFL.txt](assets/fonts/OFL.txt)).
