# Fountain Nib

Fountain screenwriting inside Obsidian. Script notes get a screenplay look while
you write, and the PDF is the finished script. There are no panels, toolbars, or
always-visible export buttons.

What it does and why: [docs/DESIGN.md](docs/DESIGN.md).

> **Status: early development (build step 1 of 5).** Right now the plugin only
> highlights scene headings, and it does so in every note. Limiting it to
> script notes is step 2.

## Writing a script

Put a Markdown note in a folder named `Scripts` (or `Script`, `Screenplay`,
`Screenplays`; any depth, any case) and write in
[Fountain](https://fountain.io/syntax):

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
    markdownRegions.ts       Frontmatter and code fences to ignore
  editor/
    fountainDecorations.ts   CodeMirror styling built from the classifier
tests/                       Vitest unit tests for src/fountain
styles.css                   Editor styles (all classes prefixed fn-)
docs/DESIGN.md               Design decisions
```

### Conventions

- Pure logic lives in `src/fountain/` and has unit tests. Obsidian and
  CodeMirror code only connects the pieces.
- When behavior changes, update `docs/DESIGN.md` in the same commit.

## License

[MIT](LICENSE).
