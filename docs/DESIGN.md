# Fountain Nib: Design

Fountain screenwriting inside Obsidian. You see a script layout while you write,
and the PDF is the finished script. There are no panels, toolbars, or
always-visible export buttons.

This document records what the plugin does and why. Decisions were made in a
design interview on 2026-12-07. When a decision changes, update this file in the
same commit as the code.

## Goals and non-goals

**Goals**

- Script-style highlighting and layout for [Fountain](https://fountain.io/syntax)
  in ordinary Obsidian notes.
- A correct, professional PDF with a title page.
- A fast, keyboard-driven synonym lookup.
- Stay out of the way: the plugin adds no UI except commands and one menu item.

**Non-goals**

- A separate screenwriting environment (navigator, sidebar, index cards, statistics).
- Round-tripping with Highland, Final Draft, or other apps. Scripts leave
  Obsidian only as PDFs.
- Importing scripts. You bring scripts in by hand (see [Script notes](#script-notes)).

## Script notes

A **script note** is a Markdown (`.md`) note that:

1. sits inside a folder named `Screenplay`, `Screenplays`, `Script`, or
   `Scripts`. The folder can be at any depth, and capitals don't matter
   (`Projects/Heist/scripts/draft.md` counts); **and**
2. does not have `fountain: false` in its frontmatter. Use this to keep
   outlines, character notes, and research inside a script folder without
   script styling.

Every feature applies only to script notes: highlighting, export, and synonyms.

_Why `.md` and not `.fountain`:_ everything leaves Obsidian as a PDF, so
nothing needs to stay in pure Fountain format, and `.md` keeps Obsidian's
links, tags, search, and properties working. To bring in a Highland script,
export it as `.fountain`, rename it to `.md`, and move it into a script folder.

## Fountain support

The plugin follows the [Fountain 1.1 syntax](https://fountain.io/syntax), with
the Markdown adjustments listed below.

### Supported elements (v1)

| Element       | Recognized when                                                                                                                                                                                                                                                                                            | Editor styling               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Scene heading | Starts with `INT`, `EXT`, `EST`, `INT./EXT`, `INT/EXT`, `EXT/INT`, or `I/E`, followed by `.` or a space (any case); or forced with a single leading `.` followed by a letter or digit. Must have a blank line (or the start of the script) before it and a blank line (or the end of the script) after it. | Bold, accent color           |
| Character     | An all-caps line (containing at least one letter) with a blank line before it and a screenplay line (indented at most three spaces) right after it; or forced with a leading `@`. An optional `(V.O.)`-style extension is allowed.                                                                         | Indented 2.2"                |
| Dialogue      | The lines after a character, up to the next blank line.                                                                                                                                                                                                                                                    | Narrow column                |
| Parenthetical | A line inside dialogue wrapped in `( )`.                                                                                                                                                                                                                                                                   | Indented, muted              |
| Transition    | An all-caps line ending in `TO:`, with blank lines on both sides; or forced with a leading `>` (without a closing `<`).                                                                                                                                                                                    | Right-aligned, bold, colored |
| FADE IN       | Any line starting with `FADE IN` (any case, anywhere, with or without `>`; `FADE INTO` doesn't count). A transition that opens the script, so it sits flush left as in a printed script.                                                                                                                   | Left-aligned, bold, colored  |
| Centered text | `>text<`                                                                                                                                                                                                                                                                                                   | Indented 2.2"                |
| Page break    | A line of three or more `=`.                                                                                                                                                                                                                                                                               | Subtle rule                  |
| Emphasis      | `*italic*`, `**bold**`, `***bold italic***` (rendered by Obsidian), and `_underline_` (by the plugin).                                                                                                                                                                                                     | As named                     |
| Action        | Any other line; forced with a leading `!` (use `!FADE IN` to keep a sentence starting with "Fade in" as action).                                                                                                                                                                                           | Plain                        |

Markdown-only lines (see below) separate elements the same way blank lines
do: a heading or comment line between a character and the next line means
that next line isn't dialogue.

Fountain lets you indent elements, but Markdown treats a line indented by four
or more spaces (or a tab) as code. Elements may therefore be indented by **up to
three spaces**. Anything indented further is ordinary text.

### Not supported

Dual dialogue (`^`), lyrics (`~`), sections (`#`), synopses (`=`), Fountain
notes (`[[ ]]`), and boneyard (`/* */`). Use Obsidian comments (`%% %%`) for
notes to yourself.

### Markdown adjustments

Script notes are still Markdown, so a few things clash. In script notes:

- **`>` lines** (centered text and forced transitions) would be blockquotes in
  Markdown. The plugin hides the blockquote styling and applies script styling
  instead.
- **`_text_`** means underline, as in Fountain, not italics as in Markdown.
- **`_text_`** follows Markdown's rules for where it can start and end, so
  `snake_case` words are not underlined. An underlined span can't itself
  contain `_`, and underscores inside `` `inline code` `` and URLs are left
  alone.
- **`===` page breaks** need a blank line above them. Directly under a line
  of text, Markdown reads `===` (or `---`) as turning that paragraph into a
  heading, and the plugin agrees: the paragraph and the underline are
  Markdown and are left out of the PDF.
- **Horizontal rules** (`---`, `***`, `___` on their own line) are Markdown.
- **Ignored entirely:** frontmatter, fenced code blocks, and `%% %%` comments
  (whole-line, multi-line, or inline: the text around an inline comment is
  still screenplay text).
  Nothing inside them is treated as screenplay text.
- **Headings (`# …`)** stay Markdown headings. You can use them as private
  outline markers, and they are left out of the PDF.

## Editor styling

- **Layout:** standard screenplay proportions, matching the PDF. Character
  names start at a fixed indent, dialogue sits in a narrow column,
  parentheticals are indented further, and transitions are right-aligned.
  The text column is as wide as a printed page's 6" text area, 60 Courier
  characters, whatever the font size or the "Readable line length" setting,
  so lines wrap where the PDF wraps them (Highland's Narrow column does the
  same). Courier Prime's characters are 0.6em wide, so the column is 36em,
  which also holds whatever the font size. Character names start 22
  characters in (2.2"), dialogue starts 10 in and is 35 wide (1" and 3.5"),
  and parentheticals start 16 in and are 25 wide (1.6" and 2.5"). The
  indents are fractions of the column, so they scale down in panes narrower
  than a page.
- **Narrow columns** (fewer than 45 characters, such as a phone held
  upright, a split pane, or iPad Split View) use a compact layout instead of
  the scaled page. The choice is made by the column's width in characters
  (a CSS container query on the column, 45 × 0.6em = 27em), not by device,
  so a phone held sideways gets the page layout. The compact layout follows
  Highland Pro's phone editor, measured from screenshots of the same scene
  at the same text size (about 35 characters a line). A narrow line is too
  short for the page's dialogue column (a scaled page leaves dialogue about
  20 characters), so dialogue runs to the right margin instead of being
  indented on both sides. The indents are counts of characters, not
  fractions of the line, so they mean the same at every width and text
  size: dialogue starts 8 characters in and character names 12 (Highland:
  7.9 and 12.1), keeping names clearly right of the dialogue.
  Parentheticals start 10 in and stop 2 short of the margin (an estimate;
  not yet measured). On a line shorter than 35 characters each indent
  shrinks in proportion, so very narrow lines keep room for text.
- **Phone margins:** script notes get 16px side margins instead of
  Obsidian's 24px, which gives each line about two more characters.
- **Why names aren't centered:** dialogue sits left of center (1" in from
  the left, 1.5" from the right), so a name centered on the whole line
  lands right of the dialogue under it and right of where the PDF prints
  it. Names were centered at first, and looked pushed to the right.
- **Display only:** the note's text is never changed. Everything stays flush
  left in the file, and turning the plugin off shows plain text.
- **Capitals:** scene headings and transitions are _shown_ in capitals as soon as the line
  becomes one (for example, on typing the period in `int.`), but the text
  you typed is kept. This follows plain-text editors (Highland, Beat), which
  never rewrite your source to change how it looks; rewriting text as you
  type would also fight with undo and paste. The PDF prints them in
  capitals too. Other elements are shown as typed (a forced character such
  as `@McCLANE` keeps its mixed case, as Fountain intends).
- **Colors:** taken from the active theme (`--text-accent`, `--text-muted`,
  and so on), so the plugin works in light and dark mode with any theme. There
  are no color settings. The one exception is dark mode (see
  [Dark mode palette](#dark-mode-palette)).
- **Font:** script notes are written in Courier Prime (bundled, the same font
  as the PDF and Highland Pro's screenplay font), at the theme's text size.
- **Marking script notes:** a script note's editor carries the `fn-script`
  class (its font keys on this, so it works in any editor, including
  embedded ones), and its tab carries `fn-script-view` (the dark palette and
  reading-view font key on this, so they cover reading view too).
- **Modes:** Live Preview, Source mode, and reading view (see
  [Reading view](#reading-view)).

### Dark mode palette

In dark mode, a script note's tab uses its own palette, built for long
writing sessions on the principles of
[Material 3's dark theme](https://m3.material.io/styles/color/system/how-the-system-works):
dark grey rather than black, off-white rather than white text, and
desaturated, light accent colors. The values are tones from Material 3's
HCT tonal palettes (tone 0 is black, 100 is white), so their contrast is
predictable; ratios are against the background.

| Role                                 | Tone        | Value     | Contrast |
| ------------------------------------ | ----------- | --------- | -------- |
| Background                           | neutral 6   | `#131313` | n/a      |
| Text                                 | neutral 90  | `#e2e2e2` | 14.3:1   |
| Muted text (parentheticals, title)   | neutral 70  | `#ababab` | 8.1:1    |
| Faint text (page breaks)             | neutral 55  | `#848484` | 5.0:1    |
| Accent (scene headings, transitions) | sky blue 80 | `#83cfff` | 10.9:1   |
| Caret                                | orange 70   | `#ff8e33` | 8.1:1    |
| Selection                            | orange 30   | `#693b19` | n/a      |

- **Why not black:** pure black next to bright text causes halation (text
  seems to glow and smear), and makes it hard to show depth. Tone 6 is
  Material 3's dark surface.
- **Faint text** is tone 55, not 50, so the `===` of a page break still
  meets WCAG AA (4.5:1); tone 50 (`#777777`) gave 4.1:1.
- **Why not white text:** near-white at full strength is glaring over hours;
  tone 90 keeps contrast far above WCAG AAA (7:1).
- **Two hues, two jobs:** sky blue (HCT hue 238) marks the script; orange
  (hue 53) marks you: the caret and the selection. Scene headings and
  transitions are sky blue at tone 80 (Material 3's dark-theme accent tone),
  a light blue like Highland Pro's scene headings. The caret is tone 70, a
  little stronger, because a one-pixel line needs more color to find at a
  glance.
- **Selection:** the caret's orange, muted (chroma 30) at tone 30, Material
  3's dark "container" tone, so it reads as amber. Text keeps 7.2:1 on it
  (WCAG AAA) and scene headings 5.5:1. Muted text drops to 4.1:1 while
  selected, accepted because a selection is transient and a darker one would
  be hard to see. Blue is the usual selection color and was tried first
  (`#2d4960`); orange was chosen to match the caret and to keep blue for
  scene headings alone. `==Highlights==` keep the theme's color.
- Replaces the earlier Highland Pro Monokai colors (`#232323`, `#f7f7f7`, a
  pink caret).

### Reading view

Reading view gets the same styling as the editor: layout, colors, and font.
A Markdown post-processor (`obsidian/readingView.ts`) asks Obsidian for each
rendered block's source lines, classifies the whole note with the same
classifier as the editor, and adds the same `fn-` classes:

- A block whose lines are all one element (a scene heading, a transition, an
  action paragraph) gets the class on its paragraph or blockquote.
- A block mixing elements (a character, parenthetical, and dialogue) is
  split at its line breaks into one `fn-line` per source line, each with its
  own class. If the number of rendered lines doesn't match the source (for
  example, with Obsidian's "Strict line breaks" on, which joins lines), the
  block is left unstyled rather than guessed at.
- **Underline:** Obsidian renders `_text_` as italics. The plugin finds each
  line's emphasis with the PDF's parser (`fountain/inlineText.ts`), which
  knows which spans are `_underline_` and which are `*italic*`, and matches
  them in order to the rendered `<em>` elements, so `*really*` and
  `_really_` on one line are told apart. A span with no rendered `<em>` is
  skipped, so one mismatch doesn't stop the underlines after it.
- **Refreshing:** when a note becomes or stops being a script note (renamed
  into or out of a script folder, or `fountain: false` added or removed),
  its reading view is rendered again (`obsidian/scriptViews.ts`), as the
  editor is rechecked.
- **Spaces:** HTML collapses runs of spaces, so `INT.  KITCHEN` (two
  spaces) would show one. Script paragraphs keep their spaces
  (`white-space: pre-wrap`), as in the editor and PDF. The newline Obsidian
  leaves after each rendered line break is removed first, so it doesn't
  become a blank line.
- Reading view never has less styling than the editor. Like the editor, it
  shows text as typed: forcing characters (`@`, `>`, `<`) stay visible.

## Title page

Title page fields come from a Fountain title page at the top of the script:
`Key: value` lines, starting with a standard key (`Title`, `Credit`,
`Author`, `Authors`, `Source`, `Draft date`, `Date`, `Contact`, `Copyright`,
`Notes`, `Revision`) and ending at the first blank line. A value can continue
on lines indented three spaces or a tab. Keys are case-insensitive, and spaces
become underscores (`Draft date` → `draft_date`). The block is shown muted in
the editor and is not printed in the script.

Fields can also come from the note's frontmatter (Obsidian properties), which
Obsidian can collapse out of view; if both give a field, the Fountain title
page wins (`author` and `authors` count as one field). Property names work in
any case and with spaces (`Draft date` is `draft_date`):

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

- If there is no `title`, the note's filename is used.
- As in Fountain, a script whose first line starts with a title-page key
  (`Notes: she left early.`) is read as a title page. Start the line with
  `!` to keep it as action.
- Each script carries its own author and contact. There are no defaults in
  settings.
- Empty or missing fields are simply left off the title page.
- **Layout:** title, credit, and author (`authors` also works) are centered,
  starting about a third of the way down, with a blank line between them.
  Contact sits in the bottom-left corner and the draft date in the
  bottom-right, as in the Fountain recommendation. Fields print as typed
  (emphasis works), so write the title in capitals if you want it that way.
- **Values:** a field can be text, a multi-line block (`|`), or a list; each
  line or item prints on its own line. The title page has no page number.

## PDF export

- **Engine:** the plugin builds the PDF itself, so it controls pagination and
  works on mobile.
- **Format:** US Letter, Courier Prime 12pt (10 characters per inch, 6 lines
  per inch), 1.5" left margin, 1" top and right margins. 55 lines per page.
  The title page is unnumbered; the first script page is page 1 and shows no number; from page 2 on, the number (`2.`) sits top right, 0.5" from the top. `===` forces a page break.
  Scene headings and transitions print in bold capitals, matching the editor.
- **Element positions** (from the 1.5" left margin): action and scene
  headings use the full 6"; character names start 2.2" in; dialogue starts
  1" in and is 3.5" wide; parentheticals start 1.6" in and are 2.5" wide;
  transitions are right-aligned; centered text is centered. These match the
  editor's proportions.
- **Spacing:** consecutive lines of one element stay together, and elements
  are separated by exactly one blank line, however many blank lines the note
  has. Scene headings get two blank lines before them (Final Draft's default),
  except at the top of a page.
- **Page breaks:** a block never leaves a single line alone: action and
  dialogue split only with at least two lines on each page, and a shorter
  block moves to the next page whole. A scene heading always has the start
  of the following block under it. Dialogue never splits right after a
  parenthetical, prefers to split after a sentence ends, prints `(MORE)`
  under the first part, and repeats the character name with `(CONT'D)` on
  the next page (unless the name already ends with it).
- **Emphasis:** `*italic*`, `**bold**`, `***bold italic***`, and
  `_underline_` print in the matching Courier Prime style; escaped markers
  (`\*`) print as plain characters. Underline uses the same rule as the
  editor (`fountain/emphasis.ts`), so `snake_case` is never underlined.
- **Forcing characters** (`.`, `!`, `@`, `>`, and `<` on centered text) are
  not printed.
- **Scene numbers:** off.
- **Markdown content:** `%% %%` comments and `#` headings are left out,
  `[[links]]` print as plain text (their display text if they have an alias),
  Markdown links `[text](url)` print their text, and embeds and images are
  dropped (a line holding only an embed disappears). An inline comment
  leaves no gap: `Mara %%note%% waits.` prints as `Mara waits.`
- **Obsidian-only syntax:** `==highlights==`, `~~strikethrough~~`, and
  `` `inline code` `` print their text without the markers (and nothing
  inside code is treated as emphasis). Tags (`#draft`) and footnotes
  (`[^1]`, `^[note]`) are left out. Strikethrough prints as plain text
  because Fountain has no strikethrough; delete text you want cut.
- **Unsaved text:** if the note is open in an editor, the export uses the
  editor's current text, so a change typed a moment ago is included even
  before Obsidian saves it.
- **Where to start it:** the command **Export to PDF** in the
  command palette (you can bind a hotkey), and the same item in a script note's
  right-click / "…" menu. It is not shown for non-script notes. There is no
  ribbon icon.
- **Progress:** a notice shows while the PDF is being built. Starting the
  same note's export again before it finishes does nothing.
- **Errors:** if export fails, a notice names the note and the reason; the
  details go to the developer console.
- **Output:** saved next to the note as `<note name> <YYYY-MM-DD>.pdf`, in
  local time. Another export on the same day becomes `… (2).pdf`, `… (3).pdf`,
  and so on, so nothing is overwritten. The PDF opens after export.

## Synonyms

- **Command:** **Show synonyms**, which you bind to a hotkey. It works on the
  word at or just before the cursor (including just after punctuation:
  `waits.|` looks up "waits"), or on the current selection. A selection
  of up to four words is looked up as a phrase (`look at` → `examine`,
  `regard`); a longer one gets a notice. Like every feature, it is available
  only in script notes.
- **Popup:** Obsidian's own menu, opened at the cursor, so it matches the
  theme and closes with Esc or a click elsewhere. Arrow keys move through it
  and Enter replaces the word. It has a labelled section per part of speech
  (**Verbs**, **Nouns**, **Adjectives**, **Adverbs**), up to 20 words each;
  a section of one word is left out, as it is usually noise. Choosing one is
  one undoable edit, and capitalization is preserved (`Walked` → `Strolled`,
  `WALKED` → `STROLLED`).
- **Data:** the free [Datamuse API](https://www.datamuse.com/api/) ("means
  like" query with part-of-speech tags, no key). Each result goes in the
  section of its first part-of-speech tag, keeping Datamuse's order
  (WordNet's synonyms first, then ranked related words). Results with no
  part of speech are dropped, and so are forms of the looked-up word: a
  suggestion whose first word is the looked-up word's first word plus `s`,
  `es`, `d`, `ed`, `ing`, `e`, `in` or `'s`, or the reverse (`looke`,
  `lookin`, `looking at` for "look"; `look` for "looked"). Other endings are
  kept, so "door" still offers `doorway`. Sections follow Datamuse's ranking:
  "angry" opens with adjectives, "door" with nouns.
- **Third-person verbs:** a word like "looks" or "peers" is usually a verb in
  an action line, but Datamuse reads it as a plural noun (appearance;
  colleagues) and gives its part-of-speech tags only as a noun. So a word
  ending in -s is also looked up as its base ("look") and as a verb ("to
  look"). The verb sense's synonyms that can be verbs, then the base's
  verbs, open the menu as **Verbs**, with -s added back (`watches`,
  `stares`), so they drop into the sentence. The word's own results follow.
  If there's no verb sense ("doors"), the Verbs section comes last. Verbs
  that are already inflected (`strolling`, `strolled`, `laughs`, `went`)
  are dropped, since adding -s to them can't work.
- **Network:** each lookup sends the looked-up word or phrase, and nothing
  else from the note, to `api.datamuse.com`, only when you run the command.
  The README says so. Requests use Obsidian's `requestUrl` (desktop and
  mobile) with a 5-second timeout. Results are cached in memory for the
  session, so repeat lookups are instant and send nothing.
- **States:** the menu opens once results arrive; a slow request shows a brief
  "Looking up…" notice first. No results: "No synonyms for 'xyz'". Offline or
  failed request: "Couldn't reach Datamuse. Check your connection." If the
  word was edited while the lookup ran, nothing is replaced and a notice
  asks you to run the command again. The menu opens just below the word, in
  whichever window (main or pop-out) holds the note.
- **Other inflections** come from Datamuse as they are: it answers "walked"
  with past forms and "walking" with -ing forms. Only the -s form needs the
  extra lookups above.

_Why Datamuse:_ we compared Open English WordNet, Datamuse and the Moby
Thesaurus on the word "look", against 23 words a screenwriter would want
(stare, glance, peer, gaze…). WordNet lists no synonyms at all for the main
sense, so a WordNet-only lookup would offer none of them. Moby offers all 23
but as 298 unordered entries, and bundling it adds 6–9 MB compressed to
`main.js`. Datamuse offers 17 of 23, ranked, with nothing to bundle. The cost
is network use, and part-of-speech sections instead of meaning groups.

## Architecture

```
src/
  main.ts                  Plugin entry: registers extensions and commands. Wiring only.
  fountain/                Pure logic. No Obsidian or DOM imports.
    classify.ts            Text lines → element kind (and comment-free text) per line.
    markdownRegions.ts     Separates Markdown (frontmatter, code, comments, headings, rules).
    emphasis.ts            Finds `_underline_` spans.
    titlePage.ts           Finds and reads a Fountain `Key: value` title page.
    scriptNote.ts          Script-note rules (folder names, `fountain: false`).
    inlineText.ts          Markdown inline text → styled runs (emphasis, links, embeds,
                           Obsidian-only syntax). Shared by the PDF and reading view.
    lineClasses.ts         Element kind → `fn-` CSS classes, shared by editor and reading view.
  editor/
    fountainDecorations.ts CodeMirror integration: turns classifications into decorations.
                           Marks a script note's editor with the `fn-script` class.
                           No Obsidian imports; asks a host-supplied predicate whether
                           the note is a script note.
  reading/
    scriptSection.ts       Adds `fn-` classes to a rendered reading-view block, splitting
                           mixed blocks into lines. DOM only, no Obsidian imports.
  synonyms/                Pure logic for Show synonyms. No Obsidian or DOM imports.
    target.ts              Cursor or selection in a line → the word or phrase to look up.
    matchCase.ts           Gives a replacement the capitalization of the word it replaces.
    datamuse.ts            Datamuse request URL; validates and reads its response.
    partOfSpeech.ts        Datamuse tags → part of speech; synonym and verb tags.
    verbForms.ts           Third-person -s: finding the base, adding it back, and
                           spotting verbs that are already inflected.
    sections.ts            Datamuse results → the menu's part-of-speech sections.
    lookup.ts              Runs the one or three Datamuse queries a word needs, with a
                           session cache and timeout; the fetch is passed in.
  export/                  PDF export. Everything but pdf.ts is pure.
    styledText.ts          Styled runs: word wrapping, slicing, uppercasing.
    page.ts                Page model (rows × columns of styled text) and text boxes.
    layout.ts              Classified script lines → numbered, paginated pages.
    titlePage.ts           Title page fields → title page.
    exportFileName.ts      `<note> <date>.pdf`, numbered so nothing is overwritten.
    pdf.ts                 Draws pages with pdf-lib. Font bytes are passed in.
  fonts/
    courierPrime.ts        The bundled Courier Prime font files, for the editor and the PDF.
  obsidian/
    openEditors.ts         Tracks open CodeMirror editor views, and finds the one behind
                           an Obsidian `Editor` (to place the synonyms menu at the cursor).
    synonyms.ts            The Show synonyms command: request, menu, replacement, notices.
    scriptFiles.ts         `isScriptFile`: the script-note rules applied to a vault file.
    fountainEditor.ts      Registers the editor styling and rechecks open editors on
                           rename, frontmatter change, and file open.
    pdfExport.ts           The export command and file-menu item; saves and opens the PDF.
    editorFont.ts          Registers the bundled Courier Prime for script-note editors,
                           in the main window and every pop-out window.
    scriptViews.ts         Marks script-note tabs with `fn-script-view` (dark palette,
                           reading-view font), and re-renders reading view when a
                           note's script status changes.
    readingView.ts         Reading-view post-processor: classifies the note and styles
                           each rendered block.
assets/fonts/              Courier Prime (SIL Open Font License, see OFL.txt).
tests/                     Unit tests for the pure modules, the editor field, the
                           reading-view styling (in happy-dom), and the PDF writer (Vitest).
```

`obsidian/synonyms.ts` finds the editor view through `openEditors.ts`
because Obsidian's `Editor` has no public way to get the cursor's screen
position; CodeMirror's `coordsAtPos` gives it, and `editorInfoField` (public)
links each CodeMirror view to its `Editor`.

**The page model.** Layout works on a monospaced grid: a page is 55 rows of
60 columns, and every line is placed at a row and column. Courier Prime is
monospaced, so this is exact, and it keeps all layout decisions (wrapping,
alignment, pagination) in pure, testable code. `pdf.ts` only converts rows and
columns to points and draws.

**Principles**

- **One parser, two consumers.** `fountain/classify.ts` is the single source of
  truth for what each line is. The editor styling and the PDF export both use
  it, so they can't disagree.
- **Pure core, thin adapters.** Anything that can be a pure function on strings
  is one, with unit tests. Obsidian and CodeMirror code only connects the
  pieces.
- **Whole-document classification.** Character, dialogue, code-block, and
  frontmatter detection depend on earlier lines, so the classifier runs over
  the whole document whenever it changes. It is a single linear pass, and a
  feature-length script is a few thousand lines, so this is cheap. Revisit
  only if profiling shows a problem.
- **One definition of "script note".** `obsidian/scriptFiles.ts`
  (`isScriptFile`) is the only place that decides it, and every feature
  asks it. Frontmatter comes from Obsidian's metadata cache, so adding
  `fountain: false` takes effect once Obsidian has parsed the change (a moment
  after typing), not on the keystroke itself.
- **Namespaced CSS.** All classes start with `fn-`, so they don't collide with
  themes or other plugins.
- **No comments in code.** Names and tests say what the code does; the why
  lives in this file.

## Tooling

- TypeScript in strict mode, bundled with esbuild into a single `main.js`.
  Obsidian, CodeMirror, and Lezer modules are external, so the plugin uses the
  copies that ship with Obsidian (CodeMirror breaks if two copies are loaded).
- The Courier Prime `.ttf` files are inlined into `main.js` as bytes
  (esbuild's `binary` loader), because an Obsidian plugin ships only
  `main.js`, `manifest.json`, and `styles.css`. `vitest.config.mjs` loads
  `.ttf` the same way, so tests use the real font module.
- **Bundle size:** `main.js` is about 1.8 MB, not the few hundred KB first
  estimated. Most of it is `@pdf-lib/fontkit` (about 900 KB), which pdf-lib
  needs to embed any custom font, and the inlined fonts (about 400 KB).
- No Node type definitions are loaded (`"types": []`), so code in `src/`
  can't use Node APIs by accident: the plugin must run on mobile.
- Vitest for unit tests, ESLint (typescript-eslint, type-checked) for linting,
  and Prettier for formatting.
- GitHub Actions runs format check, lint, typecheck, tests, and build on every
  push and pull request.
- Node version pinned in `.nvmrc`.
- `npm run build` and `npm run dev` copy the plugin into the vaults listed in
  `.env`. `npm run check` builds without copying (`--skip-vaults`), so
  checking unfinished work doesn't send it to your phone.

## Build order

1. Repo scaffold, with the original scene-heading highlighter moved over and
   fixed.
2. Recognizing script notes (folder rule and `fountain: false`).
3. All v1 editor styling, with tests.
4. Title page and PDF export.
5. Synonyms.

Steps 1–4 are done. Step 5 is built; the menu's keyboard handling still
needs checking in the app.

### Step 4 plan (done)

Built in this order:

1. **Layout** (`src/export/layout.ts`, pure, tested). Turns `classifyLines`
   output into positioned lines on numbered pages: wraps each element at its
   width, paginates at about 55 lines per page, honors `===`, and splits
   dialogue across pages with `(MORE)` / `(CONT'D)`. It never leaves a scene
   heading or character name alone at the bottom of a page. Scene headings are
   uppercased here. Comments and `#` headings are already removed by the
   classifier; links become plain text (alias if present), and embeds and
   images are dropped.
2. **Title page** (`src/export/titlePage.ts`, pure, tested). Frontmatter (or
   the filename for `title`) → title-page lines; empty fields are left off.
3. **PDF writer** (`src/export/pdf.ts`). Draws laid-out pages with
   [`pdf-lib`](https://pdf-lib.js.org/) using a bundled Courier Prime (SIL
   Open Font License). Building the PDF in the plugin keeps export working on
   mobile. These are the plugin's first runtime dependencies (a few hundred
   KB), accepted as normal for a PDF-exporting plugin.
4. **Obsidian wiring** (`src/obsidian/`). The **Export to PDF**
   command and the file-menu item, both only for script notes (via
   `isScriptFile`); saving with the dated, never-overwriting name; opening
   the PDF.

### Step 5 plan (synonyms)

1. **Pure logic** (`src/synonyms/`, tested). Find the target (word at or
   before the cursor, or a selection of up to four words); match the
   replacement's case to the original; turn Datamuse responses into
   part-of-speech sections, capped and filtered.
2. **Obsidian wiring** (`src/obsidian/synonyms.ts`). The command (script notes
   only), the `requestUrl` call with timeout and session cache, the menu at the
   cursor, and the notices. Check the menu's keyboard handling in the app.
3. **Docs.** README: the command and exactly what it sends over the network.

## Later

- A synonyms popup suited to long lists. With up to 20 words per
  part-of-speech section, Obsidian's menu gets long; a layout that shows
  more at once (columns per section, or a searchable list) would read
  better.
- An offline source (e.g. Moby Thesaurus, ranked by word frequency) as a
  fallback when Datamuse can't be reached.
- Publishing to the Obsidian community plugin list.
