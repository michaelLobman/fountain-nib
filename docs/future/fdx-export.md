# Future: FDX export

**Status: planned, not built.** Scoped on 2026-12-11. This is a build plan
for a fresh session: every decision below is settled, so build it as
written and only check the points marked **Verify**.

## Goal

Export a script note to `.fdx`, faithfully enough to hand it to a
collaborator, attach it to a submission, or continue the script in
another app. Use the same pipeline as the PDF export
(`classifyLines` + `printText`, `toStyledRuns`, `mergeTitleFields` /
`readTitlePage`, `saveWithFreeName`).

House rules: commit each step to `main` on its own and run `npm run check`
before every commit. Don't name other screenwriting apps anywhere in the
repo (docs, code, comments, tests). Say "other Fountain apps" or
"the receiving app".

## Step 1: a note-only line doesn't end dialogue

Today a line holding only a `[[note]]` splits elements like a blank line,
so in

```
MARA
Hi.
[[she hesitates]]
Bye.
```

`Bye.` becomes action. It should stay dialogue, as it does in other Fountain
apps.

- Change `classifyTexts`'s neighbour logic in `src/fountain/classify.ts`
  and the blank-line boundaries in `src/fountain/reclassify.ts`. Notes are
  scanned in `src/fountain/markdownRegions.ts`.
- This applies only to `[[note]]` lines. A line holding only a `%%` comment
  still separates elements, as DESIGN.md says.
- Reading view leaves such a mixed block unstyled (Obsidian renders the note
  line as a link, so the rendered line count no longer matches the source).
  Check `src/reading/scriptSection.ts` and fix it if it can be done
  cleanly; otherwise note it in DESIGN.md.
- Add tests in `tests/fountain/classify.test.ts` and `reclassify.test.ts`,
  and update DESIGN.md's Notes section.

## Step 2: scene numbers

Fountain's `#1A#` at the end of a scene heading (`INT. HOUSE - DAY #1A#`,
and forced `.HEADING #2#`).

- **Parsing:** one shared helper splits a heading into its text and its
  number (`#` followed by letters, digits, `.` or `-`, then `#`, at the end
  of the line). No auto-numbering: a scene is numbered only if the writer
  typed a number.
- **PDF:** strip the number from the heading and print it in both margins
  on the heading's first row, left of column 0 and right of column 59.
  `export/pdf.ts` already supports columns outside 0–59. The code is in
  `src/export/layout.ts` (`sceneHeadingRows`). Tests go in
  `tests/export/layout.test.ts`.
- **Editor and reading view:** leave the number where it's typed but show it
  faint, the way `[[notes]]` are (`fn-unprinted`, in
  `src/editor/fountainDecorations.ts` and `src/reading/scriptSection.ts`).
- **Capitals on Enter** (`src/fountain/capitals.ts`): the number must
  survive capitalization unchanged.
- Rewrite the scene-numbers part of `docs/future/production-features.md`
  as a section in DESIGN.md. Dual dialogue stays deferred: `^` stays
  literal text.

## Step 3: FDX export

### Format

An `.fdx` file is UTF-8 XML: a root element (`DocumentType="Script"`)
holding `<Content>` with one `<Paragraph Type="…">` per element. Each
paragraph holds `<Text>` runs, with `Style="Bold+Italic+Underline"`
(any combination) for emphasis, followed by `<TitlePage>` and the page
layout.

**Verify before writing the writer:** get a real sample file. Make one in a
free app that reads and writes FDX, covering a script note, a scene summary,
a scene number, a centered line and a page break, and A4 paper. Then copy
the exact element and attribute names, especially for:

- script notes (inline in the paragraph, or a separate list with ranges?)
- the scene summary (`SceneProperties` → `Summary`?)
- the scene number (`Number` attribute on the heading paragraph?)
- paper size in the page layout
- the page-break flag (`StartsNewPage="Yes"`?)

Keep the sample in `tests/fixtures/` so the tests use it as a reference.
Make it from scratch, not from a user script.

### Mapping

| Fountain (classifier kind)                                    | FDX                                                                                                                                                            |
| ------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sceneHeading`                                                | `Scene Heading`. The `#1A#` number goes in the scene number attribute, and the text is written without it.                                                     |
| `action`                                                      | `Action`, with the `!` forcing mark removed                                                                                                                    |
| `character`                                                   | `Character`, with `@` removed. Leave out any `(CONT'D)` the PDF adds; the receiving app adds its own.                                                          |
| `dialogue`                                                    | `Dialogue`                                                                                                                                                     |
| `parenthetical`                                               | `Parenthetical`                                                                                                                                                |
| `transition`                                                  | `Transition`, with the forcing `>` removed                                                                                                                     |
| `fadeIn`                                                      | `Action` (flush left, like the PDF)                                                                                                                            |
| `centered`                                                    | `Action`, centered (paragraph `Alignment="Center"`), with `>` and `<` removed                                                                                  |
| `pageBreak`                                                   | no paragraph; set the page-break flag on the next paragraph                                                                                                    |
| `[[note]]`                                                    | a script note. An inline note goes on its paragraph. A note-only line attaches to the paragraph above it in the same element, otherwise to the next paragraph. |
| `= synopsis` under a scene heading                            | that scene's summary (not printed)                                                                                                                             |
| other synopses, `#` sections, `%%` comments, `/* boneyard */` | dropped                                                                                                                                                        |
| `^` dual dialogue                                             | literal text (deferred)                                                                                                                                        |
| emphasis                                                      | `Text` runs with `Style` (from `toStyledRuns`)                                                                                                                 |
| blank lines                                                   | element boundaries only; no empty paragraphs                                                                                                                   |

Each line within an element is its own paragraph of that element's type
(several action lines in a row each become an `Action` paragraph), unless
the sample shows that the receiving apps expect line breaks inside a
single paragraph. **Verify** this with the sample.

Text uses `printText` (notes and comments removed) and is escaped for XML.
Emphasis markers are already resolved by `toStyledRuns`. Characters that
XML 1.0 forbids (most C0 controls) are removed.

### Title page

The title page mirrors the PDF's layout (`src/export/titlePage.ts`):

- The centered groups are title (bold, underlined, uppercase, as in the PDF),
  credit, author and source. They start at row 18, with two blank
  paragraphs between groups.
- Then blank paragraphs pad down so the corner groups end at the bottom of
  the page.
- Notes, copyright and contact are left-aligned. Revision and draft date
  are right-aligned, on their own lines after the left block: FDX can't put
  two columns on one row.
- With no title, use the note's name, as the PDF does.

Share the grouping (which fields, in what order) with `titlePage.ts`
instead of copying it. Pull out a small description of the layout that both
the PDF and FDX writers render.

### Formatting

Write only the paper size, Letter or A4 from the existing `paperSize`
setting. Don't write fonts, element indents or spacing: the receiving app
uses its own standard screenplay template, and it does its own pagination,
`(MORE)` and `(CONT'D)`.

### Code layout

- `src/export/fdx.ts`: a pure function from `(text, frontmatter,
fileName, paper)` to an XML string. No Obsidian imports, like
  `scriptDocument.ts`. Small helpers for each concern: paragraph mapping,
  note attachment, title page, XML escaping.
- `src/export/exportFileName.ts`: `exportPath` takes the extension as a
  parameter instead of the hardcoded `pdf`.
- `src/obsidian/fdxExport.ts`: the command and file-menu item, registered
  from `main.ts` next to `registerPdfExport`. Share what can be shared with
  `pdfExport.ts` (current text from an open editor, frontmatter, the
  file-exists check, error reporting) by moving it to a small module,
  rather than copying it.

### Behavior

- **Command and file-menu item:** "Export to FDX", id `export-fdx`, only for
  script notes (`isScriptFile`), with the same in-progress guard as the PDF
  export.
- **File:** `<Title> YYYY-MM-DD.fdx` in the note's folder, with a ` (2)`
  suffix when the name is taken, saved with `app.vault.create` through
  `saveWithFreeName`.
- **After saving:** show a notice with the saved path and reveal the file in
  the file explorer. If revealing isn't possible (for example the file
  explorer is turned off), the notice alone is enough.
- **Errors:** report them as the PDF export does ("Couldn't export “X” to
  FDX: …"). Never leave a partial file.

### Tests

`tests/export/fdx.test.ts`:

- Parse the output with happy-dom's `DOMParser` (`text/xml`) and assert on
  paragraph types and text, not on raw strings.
- One test per row of the mapping table, plus note attachment (inline,
  note-only line in dialogue, note-only line at the start of a block),
  synopsis attachment, title-page fields and their absence, emphasis
  styles, XML escaping (`&`, `<`, quotes, forbidden controls), paper size,
  and the page-break flag.
- A test against the reference sample in `tests/fixtures/`.
- `exportFileName.test.ts`: the new extension parameter.

Manual check: export a sample script that covers every element and open it
in a free app that reads FDX. Fix whatever it shows wrong, and add a test
for each fix.

### Docs

- **DESIGN.md:**
  - Rewrite the non-goal "Import or export tools for other screenwriting
    apps": scripts leave as PDF, FDX, or their own text, and importing is
    still a non-goal.
  - Change the goal to "commands, two menu items, and two settings".
  - Add an "FDX export" section with the mapping and the reasons
    (FADE IN as Action for the flush-left look; paper size only so the
    receiving app's template applies; notes go along because collaborators
    should see them, but comments and boneyard are private).
- **README:** mention FDX export next to PDF export.
- Delete this file once FDX export is built.
