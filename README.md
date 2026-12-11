# Fountain Nib

Write screenplays in [Fountain](https://fountain.io/syntax) syntax with minimal
styling and PDF export.

**Lines break in the editor exactly where they break in the PDF.** The
editor's column holds 60 characters, the width of a printed page's text, and
wraps by the same rules as the export, so what you see while writing is
what prints, line for line ([details](#title-page-and-pdf)).

![A script note in the editor next to its exported PDF](https://raw.githubusercontent.com/michaelLobman/fountain-nib/main/docs/screenshot.png)

<sub>Shown in dark mode.</sub>

Works on desktop and mobile. The plugin makes no network requests.

What it does and why: [docs/DESIGN.md](https://github.com/michaelLobman/fountain-nib/blob/main/docs/DESIGN.md).

## Install

Fountain Nib is awaiting review for Obsidian's community plugin list. Until
it's listed, install it manually (below).

From Obsidian, once listed: open **Settings → Community plugins → Browse**,
search for **Fountain Nib**, then install and enable it.

Manually: download `main.js`, `manifest.json`, and `styles.css` from the
[latest release](https://github.com/michaelLobman/fountain-nib/releases/latest)
into your vault's `.obsidian/plugins/fountain-nib/` folder. Then open
**Settings → Community plugins**, reload the list, and turn on
**Fountain Nib**.

## Writing a script

Add `fountain: true` to a note's properties (frontmatter) and write in
[Fountain](https://fountain.io/syntax). The note can be in any folder. Only
notes with this property get script styling and **Export to PDF**.

```
---
fountain: true
---
INT.  OFFICE - NIGHT

Mike muses that someone should have figured out writing software long ago.

MIKE
(to himself)
I guess I'll just do it.
```

Or run **Make this note a script** from the command palette, which adds
the property for you. To skip even that, keep it in a template (the core **Templates**
plugin) and insert that into each new script.

To bring in a script from other Fountain apps, paste its text into a new
note and run **Make this note a script**. A title page at the top still
works as the title page.

Scene headings, transitions, and character names are written in capitals
when you press Enter at the end of the line: `int. office - night` becomes
`INT. OFFICE - NIGHT`. While you type, the line already shows in capitals.
After a scene heading or transition (`FADE IN` too), Enter also leaves
a blank line under it.
The endings `FADE OUT.`, `FADE TO BLACK.`, `CUT TO BLACK.`, and `THE END`
are transitions as you type them, in any case and with or without the
period, without a leading `>`. `THE END` can be the note's last line.
A name only has to be typed in capitals once: after
`MIKE` has spoken, `mike` + Enter becomes `MIKE`. To keep the lowercase
text, undo once. Start a line with `!` to keep it as action. The note stays
plain Fountain, so it reads correctly in other Fountain apps.

Lines changed without pressing Enter (edited in the middle, pasted, or
written before this feature) can stay in lowercase. Run **Capitalize scene
headings, transitions, and character names** from the command palette to
fix the whole script at once; one undo reverts it.

Fountain's `[[notes]]` are for notes to yourself: they are shown faint in
the editor and never print, as in other Fountain apps. So are Obsidian's
`%% comments %%`, Fountain's boneyard (`/* … */`, also faint), and synopsis
lines (`= …`). In script notes, `[[ ]]` is a note, not a link to print: a
`[[link]]` still opens its note in Obsidian, but its text is left out of
the PDF. Embeds (`![[…]]`) are dropped as before.

Not supported: dual dialogue (`^`), lyrics (`~`), and sections (`#`, which
stay Markdown headings and are left out of the PDF). The full list of
supported elements is in
[docs/DESIGN.md](https://github.com/michaelLobman/fountain-nib/blob/main/docs/DESIGN.md#fountain-support).

## Title page and PDF

Write a Fountain title page at the top of the script, ending with a blank
line:

```
Title: Fountain Nib
Credit: Written by
Author: Michael Lobman
Draft date: 2026-12-07
Contact:
    you@example.com

INT.  OFFICE - NIGHT
```

Title, credit, author, and source are centered, with the title in bold
capitals; notes, copyright, and contact
go in the bottom-left corner; revision and draft date (or `Date`) in the
bottom-right. Or add the same fields as properties (frontmatter). Any you
leave out are left off the page, and the note's name is used if there is no
`title`. Properties with these names print even if they're there for
something else, such as a `date` or `source` added by a template or the
Web Clipper; rename or remove those in script notes:

```yaml
---
fountain: true
title: Fountain Nib
credit: Written by
author: Michael Lobman
draft_date: 2026-12-07
contact: |
  you@example.com
---
```

Run **Export to PDF** from the command palette (bind a hotkey if
you like) or from the note's right-click / "…" menu. The PDF is saved next to
the note as `<title> <date>.pdf`, named after the title page (or the note, if
there is no title), and opens right away. Exporting again
the same day adds ` (2)`, ` (3)`, and so on, so nothing is overwritten.

PDFs are US Letter. For A4, open **Settings → Fountain Nib** and set
**Paper size** to **A4**. The text keeps the same width, so lines break at
the same words; an A4 page holds 58 lines of script instead of 54.

Script notes are written in Atkinson Hyperlegible Mono, a font the Braille
Institute designed to be easy to read; the PDF is set in Courier Prime, the
standard screenplay face. The editor's column is exactly 60 of its
characters wide, like the page, and both break lines at the same places: at
spaces, and after hyphens and dashes. So in a pane at least a page wide,
every line ends at the same word in the editor as in the PDF, at any font
size. Formatting marks the PDF doesn't print, like `*` or a leading `@`, take
room on the line while they show. Courier Prime covers Latin scripts only. Other
characters (Greek, Cyrillic, CJK, arrows, emoji) print as empty boxes, and
the export names any it finds.

## Colors

Script notes use Sky, a palette made for long writing sessions, in light and
dark mode. It has blue scene headings and transitions, and an orange caret
and selection on a soft white or dark gray page. Character names and dialogue
are in the text color.
Every color meets WCAG AA contrast against the page, and body text meets AAA.

For a plainer page, open **Settings → Fountain Nib** and set **Script colors**
to **Monochrome**: scene headings and transitions then stay in the text color,
marked by bold and capitals alone. The caret and selection stay orange.

Each colored part of a script has a CSS variable. To change any of them, add
a [CSS snippet](https://help.obsidian.md/snippets):

```css
/* Both modes */
.fn-script-view {
  --fn-scene-heading-color: #e5484d;
}

/* Dark mode only */
.theme-dark .fn-script-view {
  --fn-background: #1b1b1f;
  --fn-caret-color: #ffd60a;
}
```

The variables: `--fn-background`, `--fn-text-color`,
`--fn-scene-heading-color`, `--fn-transition-color`, `--fn-character-color`,
`--fn-parenthetical-color`, `--fn-title-page-color`, `--fn-page-break-color`,
`--fn-unprinted-color` (notes and boneyard), `--fn-caret-color`, and `--fn-selection-color`.

## Development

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

### Installing a build

A build goes to `dist/fountain-nib/`, which holds `main.js`, `manifest.json`,
and `styles.css`. Copy that folder into your vault at
`.obsidian/plugins/fountain-nib/`, then toggle the plugin off and on.

To have every build copy the plugin into your vaults, copy `.env.example` to
`.env` and list each vault's `.obsidian/plugins/fountain-nib` folder in
`OBSIDIAN_PLUGIN_DIRS`, one per line. Each must be a real folder, not a
symbolic link: iCloud does not sync links, so a linked plugin never reaches
your phone. With a synced vault, the phone picks up the new build after it
syncs and Obsidian is restarted.

### Conventions

- Pure logic lives in `src/fountain/` and `src/export/` and has unit tests.
  Obsidian and CodeMirror code only connects the pieces. The code layout is in
  [docs/DESIGN.md](https://github.com/michaelLobman/fountain-nib/blob/main/docs/DESIGN.md#architecture).
- No comments in code; the reasons behind decisions go in `docs/DESIGN.md`.
- When behavior changes, update `docs/DESIGN.md` in the same commit.

## License

[MIT](https://github.com/michaelLobman/fountain-nib/blob/main/LICENSE). The bundled Courier Prime and Atkinson Hyperlegible Mono fonts are under the SIL Open Font
License ([assets/fonts/OFL.txt](https://github.com/michaelLobman/fountain-nib/blob/main/assets/fonts/OFL.txt),
[assets/fonts/OFL-AtkinsonHyperlegibleMono.txt](https://github.com/michaelLobman/fountain-nib/blob/main/assets/fonts/OFL-AtkinsonHyperlegibleMono.txt)).
