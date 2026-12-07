# Fountain Nib

Fountain screenwriting inside Obsidian. Script notes get a screenplay look while
you write, and the PDF is the finished script. There are no panels, toolbars, or
always-visible export buttons.

What it does and why: [docs/DESIGN.md](docs/DESIGN.md).

> **Status: early development (build step 3 of 5).** Script notes get full
> screenplay styling in the editor. Title page and PDF export are step 4.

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

## Install (manual)

1. Build the plugin (see [Development](#development)). The result is
   `dist/fountain-nib/`, which holds `main.js`, `manifest.json`, and
   `styles.css`.
2. Copy that folder into your vault at `.obsidian/plugins/fountain-nib/`.
3. In Obsidian, open **Settings → Community plugins**, reload the list, and
   turn on **Fountain Nib**.

To update, rebuild, copy the folder again, and toggle the plugin off and on.

## Development

Requires Node 24 (pinned in `.nvmrc`; run `nvm use`).

```sh
npm install
npm run dev     # rebuild dist/fountain-nib/ on every change
npm run check   # format check, lint, typecheck, tests, production build
```

Individual scripts: `build`, `typecheck`, `lint`, `format`, `test`,
`test:watch`. CI runs `npm run check` on every push and pull request.

### Layout

```
src/
  main.ts                    Plugin entry point (wiring only)
  fountain/                  Pure Fountain logic, no Obsidian imports
    classify.ts              Lines → element kinds (the one parser)
    markdownRegions.ts       Markdown to ignore: frontmatter, code, comments, headings
    emphasis.ts              Finds _underline_ spans
  scripts/
    scriptNote.ts            Which notes are script notes (pure rules)
  editor/
    fountainDecorations.ts   CodeMirror styling built from the classifier,
                             shown only in script notes
  obsidian/
    scriptNotes.ts           Applies the script-note rules to Obsidian files
                             and keeps open editors up to date
tests/                       Vitest unit tests
styles.css                   Editor styles (all classes prefixed fn-)
docs/DESIGN.md               Design decisions
```

### Conventions

- Pure logic lives in `src/fountain/` and `src/scripts/` and has unit tests. Obsidian and
  CodeMirror code only connects the pieces.
- When behavior changes, update `docs/DESIGN.md` in the same commit.

## License

[MIT](LICENSE).
