# Development

Requires Node 24 (pinned in `.nvmrc`; run `nvm use`).

```sh
npm install
npm run dev     # rebuild dist/fountain-nib/ on every change
npm run check   # format check, lint, typecheck, tests, production build
                # (does not copy into your vaults)
```

Individual scripts: `build`, `typecheck`, `lint`, `format`, `test`,
`test:watch`, and `bench` (keystroke and export timings on long scripts).
CI runs `npm run check` on every push and pull request. One test opens an
exported PDF with qpdf, and is skipped when qpdf isn't installed; install it
(`brew install qpdf`) to run it locally.

## Installing a build

A build goes to `dist/fountain-nib/`, which holds `main.js`, `manifest.json`,
and `styles.css`. Copy that folder into your vault at
`.obsidian/plugins/fountain-nib/`, then toggle the plugin off and on.

To have every build copy the plugin into your vaults, copy `.env.example` to
`.env` and list each vault's `.obsidian/plugins/fountain-nib` folder in
`OBSIDIAN_PLUGIN_DIRS`, one per line. Each must be a real folder, not a
symbolic link: iCloud does not sync links, so a linked plugin never reaches
your phone. With a synced vault, the phone picks up the new build after it
syncs and Obsidian is restarted.

## Conventions

- Pure logic lives in `src/fountain/` and `src/export/` and has unit tests.
  `src/beats/` keeps its text, layout, and undo logic pure and unit-tested;
  the board's DOM code is tested under happy-dom.
  Obsidian and CodeMirror code only connects the pieces. The code layout is in
  [DESIGN.md](DESIGN.md#architecture).
- Comment only a reason the code can't show; the reasons behind decisions go in
  `docs/DESIGN.md`.
- When behavior changes, update `docs/DESIGN.md` in the same commit.

## Releasing

Bump the version in `manifest.json`, `package.json`, and `versions.json`,
commit, then push a tag with the bare version (`1.0.1`, no `v`). The release
workflow checks the versions match, runs `npm run check`, attests the build
provenance of `main.js`, `manifest.json`, and `styles.css` (the community
directory recommends it), and drafts a release with them attached. Publish
the draft on GitHub.
