# Fountain Nib: Design

Fountain screenwriting inside Obsidian. You see a script layout while you write,
and the PDF is the finished script. Writing a script involves no panels,
toolbars, or always-visible export buttons. Stories can be planned first as
index cards on a [beat board](#beat-board).

This document records what the plugin does and why. Each section states the
current rules with a short reason; what was tried before and the options
weighed are kept under [Decisions](#decisions). When a decision changes,
update this file in the same commit as the code.

## Goals and non-goals

**Goals**

- Script-style highlighting and layout for [Fountain](https://fountain.io/syntax)
  in ordinary Obsidian notes.
- A correct, professional PDF with a title page.
- Stay out of the way: the plugin adds no UI except commands, one menu item,
  two settings (script colors and paper size), and the
  [beat board](#beat-board).
- The note's text is a script on its own: copied into any plain-text app or
  another Fountain app, it reads the way the editor shows it (see
  [Capitals](#editor-styling)).

**Non-goals**

- A separate screenwriting environment (navigator, sidebar, statistics).
  Index cards were a non-goal until 2026-12-28; the beat board reverses that
  on purpose (see [Beat board](#beat-board)).
- An element-based editor. When the plugin is sure what a line is, it
  makes it valid Fountain, so the writer doesn't have to know the rules:
  Enter writes a scene heading, transition, FADE IN, or character name in
  capitals, and leaves a blank line after a heading, transition, or FADE
  IN. When it would have to guess the writer's intent, it leaves the text
  alone. It never chooses what the next line is, and never adds words you
  didn't type. So there is no Tab to cycle elements, no `(CONT'D)` or
  `(MORE)` typed into the note (the PDF adds them), and no name
  autocomplete (see
  [future/character-suggestions.md](future/character-suggestions.md)).
  A line that looks like a heading directly under text (`int.` ending a
  line of prose) isn't given a blank line above it: that would be a
  guess, and Fountain reads it as action too.
- Import or export tools for other screenwriting apps. Scripts
  leave Obsidian as PDFs, or as their own text, copied by hand.
- Importing scripts. You bring scripts in by hand (see [Script notes](#script-notes)).
- A synonym lookup. One was built and removed to keep the plugin lean; its
  decisions are kept in [future/synonyms.md](future/synonyms.md).
- Rewriting typed punctuation (an iOS smart em dash or ellipsis back to
  `--` or `...`). It was built and removed: it overrode punctuation typed on
  purpose, and the keyboard's own setting does the job. See
  [future/typed-punctuation.md](future/typed-punctuation.md).
- Capitalizing the first letter of each new line (action, dialogue). Left
  to the keyboard, for the same reason:
  it would override lowercase typed on purpose (dialogue continuing a
  sentence, `...and then`, `iPhone`), and phone keyboards already do it.

## Script notes

A **script note** is a Markdown (`.md`) note with `fountain: true` in its
frontmatter (properties). The property's name may be in any case
(`Fountain: true`), as title-page properties may; its value must be the
checkbox `true`. It can be in any folder. Nothing else is styled or
exported, so there is no opt-out.

The command **Make this note a script** adds the property to the open note
(it is offered only for Markdown notes that aren't scripts yet). _Why:_ a
new user who turns the plugin on sees nothing change until a note has the
property, and the command is how they find out what to do without the
README. It's a command, not a button, in keeping with the goal of adding
no UI.

Every feature applies only to script notes: styling (editor and reading
view), capitals, and export.

_Why a property:_ the opt-in belongs to the file, so it survives moving the
note and doesn't dictate how the vault is organized (other ways of marking
scripts are under [Decisions](#marking-script-notes)). The frontmatter is in Obsidian's metadata cache, so every feature can ask
"is this a script?" instantly, including the file menu.

_Why `.md` and not `.fountain`:_ everything leaves Obsidian as a PDF, so
nothing needs to stay in pure Fountain format, and `.md` keeps Obsidian's
links, tags, search, and properties working. To bring in a script from other Fountain apps,
paste its text into a new note and run **Make this note a script** (or
rename a `.fountain` file to `.md` and add `fountain: true`). Its
Fountain notes (`[[ ]]`) stay notes (see [Notes](#notes)). Import and
export commands for `.fountain` files were weighed on 2026-12-11 and left
out: pasting does the same job.

## Fountain support

The plugin follows the [Fountain 1.1 syntax](https://fountain.io/syntax), with
the Markdown adjustments listed below.

### Supported elements (v1)

Each element, when it is recognized, and how the editor styles it:

- **Scene heading** (bold, accent color): starts with `INT`, `EXT`,
  `INT./EXT`, `INT/EXT`, `EXT/INT`, or `I/E` (any case), or `EST` (capitals
  only), followed by `.` or a space; or forced with a single leading `.`
  followed by a letter or digit. Must have a blank line (or the start of
  the script) before it and a blank line (or the end of the script) after
  it. With text directly under it, it is action,
  [never a character](#headings-and-transitions-are-never-names).
- **Character** (indented 2"): an all-caps line (containing at least one
  letter, and not ending in `.`, `!`, `?` or `…` before any extension) with
  a blank line before it and a screenplay line (indented at most three
  spaces) right after it; or forced with a leading `@`; or, in the same
  places, a [known name](#character-names) in any case. An optional
  `(V.O.)`-style extension is allowed. A line that reads as a scene heading
  or transition is never a character.
- **Dialogue** (narrow column): the lines after a character, up to the
  next blank line.
- **Parenthetical** (indented, muted): a line inside dialogue wrapped in
  `( )`.
- **Transition** (right-aligned, bold, colored): a line in capitals ending
  in `TO:`, or a [common transition or ending](#transitions) in any case,
  with blank lines on both sides; or forced with a leading `>` (without a
  closing `<`). With text directly under it, it is action, never a
  character.
- **FADE IN** (left-aligned, bold, colored): a line starting with
  `FADE IN` with a blank line (or the start of the script) before it, in
  capitals (`FADE IN ON:`) or just `fade in` in any case (`fade in:`); or
  forced with a leading `>`. `FADE INTO` doesn't count. A transition that
  opens the script, so it sits flush left as in a printed script.
- **Centered text** (centered): `>text<`.
- **Page break** (subtle rule): a line of three or more `=`.
- **Note** (faint): `[[text]]`, inline, on its own line, or across lines;
  never printed (see [Notes](#notes)).
- **Emphasis** (as named): `*italic*`, `**bold**`, `***bold italic***`
  (rendered by Obsidian), and `_underline_` (by the plugin).
- **Action** (plain): any other line; forced with a leading `!`
  (`!FADE IN:` keeps a FADE IN line as action).

### Transitions

Common transitions (`CUT TO:`, `SMASH CUT TO:`, `MATCH CUT TO:`, `JUMP CUT TO:`,
`HARD CUT TO:`, `TIME CUT TO:`, `DISSOLVE TO:`, `MATCH DISSOLVE TO:`,
`FADE TO:`, `WIPE TO:`, `BACK TO:`) are recognized in any case, so `cut to:`
works on a phone. Any other line ending in `TO:` must be in capitals, as
Fountain requires, so a one-line paragraph such as `Her list comes down to:`
stays prose and isn't rewritten in capitals on Enter.

**Endings** (`FADE OUT`, `FADE TO BLACK`, `CUT TO BLACK`, `THE END`) are
also transitions, in any case, with or without a final period, and need no
leading `>`. Like every transition they need a blank line above and a blank
line or the end of the note below, so `THE END` as the last line is
recognized as soon as it's typed, without Enter. Only the whole line
counts (`Fade out the music.` is action). Enter writes them in capitals and
leaves a blank line after them, except after `THE END`, which ends the
script. _Why:_ Fountain makes them forced transitions (`>FADE OUT.`), and
`THE END` was usually written as centered text (`>THE END<`). Typing `>`
for the last lines of every script was a chore, and in Obsidian Enter after
a `>` line starts the next line with `> `. The cost: other Fountain apps
read an unforced `FADE OUT.` as action, flush left; the words are still
right.

### Headings and transitions are never names

Fountain reads any line in capitals with text right under it as a
character, which would make `INT. HOUSE - DAY` or `CUT TO:` with the first
action line directly beneath a character and its dialogue. No name looks
like a scene heading or a transition, so such a line is never a character;
with text directly under it, it is action. To keep the note real Fountain, Enter at the end of a scene
heading or transition also leaves a blank line under it (see Capitals
under [Editor styling](#editor-styling)), so the usual way of writing
never runs into this.

The same holds for sentences: a line in capitals that ends in `.`, `!`,
`?` or `…` before any extension (`BOOM. THE DOOR EXPLODES.`) is action,
not a name, even with text under it, so an action line in capitals
followed by more action doesn't print as dialogue. Names rarely end in
sentence punctuation (`MR. T` still counts).

`EST` only starts a scene heading in capitals, so a one-line paragraph
such as `Est. 1922, the hotel stands empty.` stays prose.

### FADE IN

FADE IN needs a blank line above it, and lowercase counts only when the
line is just `fade in` (with any punctuation), so a sentence such as
`Fade in the music slowly.` inside an action paragraph stays action. A
line only shows as FADE IN when it would also be written and printed as
one. Text may still follow it directly (`FADE IN:` with the first action
line under it).

### Character names

Names are learned from the script, so a name only has to be typed in
capitals once:

- **Known names:** every name used as a character in the note (in
  capitals with dialogue under it, or forced with `@`) is known
  everywhere in that note, above and below its first use. Each note has
  its own cast; names aren't shared between notes.
- **Any case:** a line that is just a known name (`Matt`, `matt`, or
  `Matt (V.O.)`), in a character's place (blank line above, text right
  under it), is a character. The name is the text before any `(`
  extension, compared without case. A sentence such as `Matt walks in.`
  never matches, because the whole name must match.
- **Only capitals teach:** a name is learned only from a character line in
  capitals or a forced one, never from a lowercase line matched to a
  known name. Otherwise a lowercase name would keep itself known after
  its last capitalized use was deleted.
- **Forcing action:** a line that is only a known name with text under it
  is read as dialogue. Start it with `!` to keep it as action.
- **Written in capitals on Enter:** pressing Enter after a known name
  (`Matt` or `matt (v.o.)`) rewrites the line in capitals (`MATT (V.O.)`)
  in the note, as part of the same edit as the new line, so one undo
  restores what was typed. See Capitals under
  [Editor styling](#editor-styling). Forced names (`@McCLANE`) keep their
  case.
- _Why:_ typing capitals on a phone means toggling caps lock for every
  name, and a lowercase `Matt` is action in other Fountain apps. A
  `characters:` list in the frontmatter was weighed and dropped: it has
  to be kept up to date by hand.
- **Name suggestions** (a popup offering `MATT` after typing `Ma`, or Tab
  completion) were left out; see
  [future/character-suggestions.md](future/character-suggestions.md).

Markdown-only lines (see below) separate elements the same way blank lines
do: a heading or comment line between a character and the next line means
that next line isn't dialogue.

Fountain lets you indent elements, but Markdown treats a line indented by four
or more spaces (or a tab) as code. Elements may therefore be indented by **up to
three spaces**. Anything indented further is ordinary text.

### Not supported

Dual dialogue (`^`), lyrics (`~`), and sections (`#`). Dual dialogue, scene
numbers, and revision marks are left out on purpose; see
[future/production-features.md](future/production-features.md).

Synopses (`= text`) and boneyard (`/* */`) are ignored like comments, so they
never print. A Fountain script brought in from another app may hold both, and
printing them would leak private notes into the finished PDF.

Boneyard text is shown faint in the editor (`fn-unprinted`), from `/*` through
`*/`. _Why:_ Obsidian draws its own `%% %%` comments faint but knows nothing of
`/* */`, so without this a boneyard looked like script text that silently
didn't print. A stray `/*` (`See example.com/*`) hides everything after it, and
the faint text shows where. `/*` and `%%` inside `` `inline code` `` don't open a
comment, as in Obsidian. No warning is given at export: the editor already
shows it. Synopses aren't styled; they're one line and start with `=`, so
they're easy to spot. Reading view doesn't mark boneyard text: Obsidian renders
it as plain text, and an inline boneyard can't be matched to the rendered
paragraph reliably.

### Notes

Fountain notes (`[[text]]`) are notes to yourself, as in Fountain: they
never print and are shown faint in the editor (`fn-unprinted`, like
boneyard). They are read like comments: inline (`Mara [[too slow?]]
waits.` prints as `Mara waits.`), on their own line (the line is
Markdown, so it separates elements like a comment line), or across lines
from `[[` to `]]`. Text in a note keeps its case when a line is written in
capitals, and doesn't count when a line is classified (`MARA [[louder]]`
is a character). `![[embeds]]` aren't notes; they are dropped as before.
`[[` inside `` `inline code` `` opens nothing.

- _Why notes, not links:_ the note's text should be a script in any
  Fountain app, and every other app hides `[[ ]]`. Printing them meant a
  script brought in from another app printed its private notes into the
  PDF unless each was rewritten as `%% %%` first. Dropping a link someone
  meant to print loses a word they'll see when proofreading; printing a
  note can send it to a reader. Links rarely belong in screenplay text.
- _Cost:_ Obsidian still treats each `[[ ]]` as a link: it opens a note
  (creating one named after the text if none exists), shows in the graph
  and the unresolved links, and typing `[[` opens link suggestions. Text
  meant to print goes outside the link (`Mara [[Mara]]`).
- Like boneyard, a stray `[[` makes everything up to the next `]]` a note,
  and the faint text shows where. Reading view doesn't mark notes:
  Obsidian renders them as links, and a link can't be told from a
  Markdown link `[text](note)` in the rendered paragraph.
- Only `[[ ]]` in the script's text are notes. Title-page properties
  (`title: "[[Heist]]"`) still print a link's text, since they are
  Obsidian properties, not Fountain.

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
- **Ignored entirely:** frontmatter, fenced code blocks, `%% %%` comments,
  `[[ ]]` notes, and `/* */` boneyard (whole-line, multi-line, or inline: the text around an
  inline comment is still screenplay text), and `= synopsis` lines.
  Nothing inside them is treated as screenplay text.
- **Headings (`# …`)** stay Markdown headings. You can use them as private
  outline markers, and they are left out of the PDF.

## Editor styling

- **Layout:** standard screenplay proportions, matching the PDF. Character
  names start at a fixed indent, dialogue sits in a narrow column,
  parentheticals are indented further, and transitions are right-aligned.
  The text column holds 60 of the editor font's characters, as a printed
  page's 6" text area holds 60 of Courier Prime's, whatever the font size or the "Readable line length" setting,
  so lines wrap where the PDF wraps them (other Fountain apps' narrow
  columns do the same). The editor font's characters are 0.632em wide
  (`--fn-char-width`), so the column is 37.92em, which also holds whatever
  the font size. Character names start 20
  characters in (2"), dialogue starts 10 in and is 35 wide (1" and 3.5"),
  and parentheticals start 14 in and are 25 wide (1.4" and 2.5"). The
  indents are fractions of the column, so they scale down in panes narrower
  than a page.
- **Narrow columns** (fewer than 45 characters, such as a phone held
  upright, a split pane, or iPad Split View) use a compact layout instead of
  the scaled page. The choice is made by the column's width in characters
  (a CSS container query on the column, 45 × 0.632em = 28.44em; container
  queries can't read `--fn-char-width`, so the number is written out), not by device,
  so a phone held sideways gets the page layout.
  The compact layout uses even steps of 4 characters: dialogue starts 4
  in and stops 2 short of the margin, parentheticals start 8 in and stop 4
  short, and character names start 12 in. The indents are counts of
  characters, not fractions of the line, so they mean the same at every
  width and text size. On a line shorter than 35 characters each indent
  shrinks in proportion, so very narrow lines keep room for text.
  _Why:_ the page's proportions, scaled down, leave dialogue about 20
  characters a line, and even short parentheticals wrap. Even steps fit the
  most words per line and are the simplest rule; the 2-character right
  bound keeps dialogue from reading as action (layouts compared under
  [Decisions](#phone-layout)).
- **Phone margins:** script notes get a 16px right margin instead of
  Obsidian's 24px, and a left margin one character wider (16px plus one
  character of the editor font), so text doesn't sit against the left edge of the
  screen. Lines still get a little more room than with Obsidian's margins.
- **Why names aren't centered:** dialogue sits left of center (1" in from
  the left, 1.5" from the right), so a name centered on the whole line
  lands right of the dialogue under it and right of where the PDF prints
  it, so it looks pushed to the right.
- **Layout is display only:** indents and alignment are styling.
  Everything stays flush left in the file, and turning the plugin off
  shows plain text.
- **Capitals:** scene headings, transitions (`FADE IN` included), and
  character names are written in capitals. Pressing Enter at the end of
  one rewrites the line in capitals in the note: `int. office - night`
  becomes `INT. OFFICE - NIGHT`, and a [known name](#character-names)
  `matt` becomes `MATT`. The capitals are part of the same edit as the new
  line, so one undo brings back the line as typed (with the cursor at its
  end). Only typed Enter at the end of a line counts: pasted text, Enter
  in the middle of a line, and notes already written are left alone; for
  those, the command **Capitalize scene headings, transitions, and
  character names** does the whole note at once, as one undo step, and
  says how many of each it changed. Names it capitalizes must have
  dialogue under them; a lowercase name with nothing under it stays
  action.
  Comments, notes, boneyard, embeds, links, inline code, tags, and footnotes in the line
  keep their case (a room number such as `#4b` or `#b` is text, not a tag,
  so it is capitalized).
  Forced names (`@McCLANE`) keep their mixed case, as Fountain intends.
  The editor and reading view show the text as it is in the note, so a
  line still in lowercase (pasted, or edited without Enter) shows that
  way; the PDF still prints these lines in capitals. _Why the text changes:_ the goal is a note that reads
  as a script anywhere. A lowercase `matt` is action in other Fountain apps,
  and a lowercase heading reads as prose when pasted into a plain-text app.
  _Why on Enter:_ Enter ends the line, so it is known by then what the line
  is; a name only becomes a character once Enter shows dialogue is next.
  Changing letters as they are typed would also fight with phone
  keyboards' own suggestions. Other elements are never rewritten.
  **A blank line after headings and transitions:** Enter at the end of a
  scene heading or transition (`FADE IN` included) inserts a blank line
  too, and the cursor goes below it, as part of the same edit, so one undo
  removes both. _Why:_ Fountain needs that blank line, and without it the
  first action line typed under a heading made the heading a character
  name in other Fountain apps. FADE IN is still recognized with text right
  under it, but a printed script leaves a blank line after it, so Enter
  does the same. `THE END` gets no blank line: nothing follows it.
  **Quote markers after `>` lines:** Obsidian treats a `>` line as a
  blockquote, so Enter after a forced transition or centered text starts
  the next line with `> `, which would make it a forced transition too.
  In script notes that carried `> ` is removed in the same edit, and the
  `>` line itself is written in capitals like any transition.
  _Why lines aren't shown in capitals:_ showing every heading and name in
  capitals (CSS `text-transform`) would hide the lines still lowercase in
  the note, which are the ones that break in other apps, so what the
  editor shows is what the note holds.
  **The line being typed** is the exception: while the cursor is on a
  scene heading, transition, FADE IN, or character name, the editor shows
  it in capitals (`fn-pending-capitals`, `text-transform`), covering
  exactly the text Enter will capitalize (`pendingCapitals` in
  `fountain/capitals.ts`, shared with the rewrite), so links, code, and
  tags keep their case. _Why:_ the line turns blue and moves into place
  as soon as it is recognized, but its capitals waited for Enter, which
  was jarring. Showing them only on the cursor's line keeps that from
  hiding anything: leave the line without Enter and it shows its real
  lowercase again. Atkinson Hyperlegible Mono is monospaced, so capitals take the
  same width and the cursor doesn't drift, and the keyboard still sees what
  was typed.
- **A name waiting for dialogue:** a character needs a line of text under
  it, so `MATT` + Enter would stay action until the first letter of
  dialogue. Instead, while the cursor is alone on the blank line right
  under a line that would be a character if text followed (a name in
  capitals, a known name, or a forced name, with a blank line above), the
  editor shows that line as a character and the cursor's line as dialogue,
  so the cursor sits at the dialogue indent. Move the cursor away, or press
  Enter again for a blank line, and the name is action again. Lines
  already read as something else (a scene heading, a transition) are left
  alone. _Why the cursor:_ a name with nothing under it isn't a character
  in Fountain, so the classifier, reading view and PDF keep that rule; only
  the editor, which knows where you're typing, anticipates the dialogue.
  A new name in capitals waits like this only if it has at most three
  words before any extension (`MARY JANE WATSON (V.O.)`); known and forced
  names wait whatever their length. _Why:_ an action line in capitals
  (`MIKE PROVES SOMETHING.`) + Enter jumped to the character indent while
  you meant to leave a blank line. Names rarely run past three words, and a
  longer line still becomes a character once text is typed under it, as
  Fountain requires. A line ending in sentence punctuation (`BOOM.`) never
  waits, since it can't be a name. A short action line in capitals without
  it (`SILENCE`) still shows indented for a moment, which is what typing
  on the next line would do anyway.
- **Colors:** script tabs use the plugin's own Sky palette in light and
  dark mode, or Monochrome if chosen in settings. Each colored part of a
  script has its own CSS variable, so a CSS snippet can change any of them
  (see [Colors](#colors)).
- **Caret:** in script notes the caret is steady, not blinking
  (`caret-animation: manual`). Obsidian uses the browser's own caret, not
  one drawn by CodeMirror, so its color comes from Obsidian's
  `--caret-color`, which a script tab sets from `--fn-caret-color`.
  _Why:_ a steady caret is less distracting than a blinking one, and
  calmer over a long writing session.
- **Font:** script notes are written in Atkinson Hyperlegible Mono
  (bundled, two variable-weight files: upright and italic), at the theme's
  text size; the PDF stays in Courier Prime. _Why:_ it was designed for
  legibility, by the Braille Institute, and reads more easily over long
  writing sessions, while Courier Prime is the face a screenplay is
  expected to print in. Every character is 0.632 em wide at every weight,
  and `--fn-char-width` is exactly that, so the column holds 60 characters
  like the page; the font isn't scaled to Courier's 0.6 em, which would
  only shrink the text (see [Editor font](#editor-font)). Bold is
  Obsidian's `--bold-weight` (600 by default), which a variable font draws
  as is rather than rounding up to a 700 face. Characters it lacks (µ, ′ ″,
  and rare Latin letters such as ō) come from the fallback monospace font
  and may not keep the column. The font is added to a window the first
  time a script note shows there (a script tab, or a script editor
  anywhere, such as a canvas card), not when the plugin loads; its files
  are only decoded then too. _Why:_ most
  vaults open more often than they show a script.
- **Line breaks:** the editor and the PDF break lines by the same rules,
  so each line ends at the same word in both: at spaces, which hang past
  the margin; after hyphens, en dashes, `…`, and a `?` followed by a
  letter or digit; and before or after em dashes. These are the breaks
  Chromium, Obsidian's engine, allows in the characters scripts use
  (measured, see [Line breaks](#line-breaks)); `export/lineBreaks.ts`
  repeats them for the PDF. A word longer than a line is split at the
  margin in both. Script editors use `white-space: pre-wrap` rather than
  CodeMirror's `break-spaces`. _Why:_ with `break-spaces` a space at the
  end of a line takes a column, so a word ending exactly at the margin
  moves to the next line in the editor but not on the page. The cost: the
  caret after trailing spaces at a wrap can sit past the margin.
  Formatting marks the PDF doesn't print (`*`, `_`, forcing characters)
  take columns while they show, so a line holding them can break earlier
  in the editor.
- **Marking script notes:** a script note's editor carries the `fn-script`
  class (its font keys on this, so it works in any editor, including
  embedded ones), and its tab carries `fn-script-view` (the colors and the
  reading-view font key on this, so they cover reading view too).
- **Modes:** Live Preview, Source mode, and reading view (see
  [Reading view](#reading-view)).

### Colors

| Variable                   | Colors                  | Light     | Dark      |
| -------------------------- | ----------------------- | --------- | --------- |
| `--fn-background`          | The script tab          | `#f9f9f9` | `#131313` |
| `--fn-text-color`          | Action and dialogue     | `#1b1b1b` | `#e2e2e2` |
| `--fn-scene-heading-color` | Scene headings          | `#00658d` | `#83cfff` |
| `--fn-transition-color`    | Transitions and FADE IN | `#00658d` | `#83cfff` |
| `--fn-character-color`     | Character names         | text      | text      |
| `--fn-parenthetical-color` | Parentheticals          | `#5e5e5e` | `#bbbbbb` |
| `--fn-title-page-color`    | The title page block    | `#5e5e5e` | `#bbbbbb` |
| `--fn-page-break-color`    | `===` page breaks       | `#6a6a6a` | `#848484` |
| `--fn-unprinted-color`     | `[[ ]]` notes, boneyard | `#6a6a6a` | `#848484` |
| `--fn-caret-color`         | The caret               | `#a85300` | `#ff8e33` |
| `--fn-selection-color`     | Selected text           | `#ffc9a8` | `#693b19` |

- **Two schemes, Sky and Monochrome:** script tabs use the
  [Sky palette](#the-sky-palette) whatever the theme, and its light or dark
  version follows Obsidian's mode. The setting **Script colors** picks
  Sky (the default) or Monochrome. Monochrome puts scene headings and
  transitions in the text color; bold, capitals and position still mark
  them, and nothing depends on seeing color. Every other value, including
  the orange caret and selection, is Sky's. Monochrome is the
  `fn-monochrome` class on the script tab (`obsidian/scriptViews.ts`), and
  its rule is wrapped in `:where()` so a snippet's `.fn-script-view { … }`
  still wins. There is no setting to fall back to the theme's colors.
- **Where they're set:** the light values are set on `body` and the dark
  values on `body.theme-dark`. A snippet's `.fn-script-view { … }` (both
  modes) or `.theme-dark .fn-script-view { … }` (one mode) sets them on the
  script tab itself, so it wins over the inherited values without
  `!important`.
- **Why a palette of its own:** theme colors aren't chosen for hours of
  reading a script: their accents and muted grays vary widely, and many fall short of
  the contrast below. One palette, tested for contrast in both modes, gives
  every writer a comfortable page from the start. Every color is still a
  variable, so a snippet can change any of them.
- **Separate variables instead of the theme's:** each part of the script
  has its own variable, so a snippet can change just scene headings. The
  script tab maps only the background, text, selection, and caret colors
  onto Obsidian's own variables, since Obsidian draws those itself.
- **A setting, no Style Settings block:** Monochrome is a setting
  because it's a choice of look, not a tweak; finer changes stay in a few
  lines of CSS. Sky stays the default (other palettes under
  [The Sky palette](#the-sky-palette)).
- **Why `--fn-*` variables:** the plugin first followed the theme, then
  redefined `--text-accent` and other theme colors in script tabs, so
  nothing could change just scene headings.

### The Sky palette

Built for long writing sessions in both modes. The values are tones from
Material 3's HCT color space (hue, chroma, and tone, where tone 0 is black and
100 is white), worked out with Google's material-color-utilities. Tone tracks
lightness, so contrast is predictable. Contrast is against the page and is
checked in `tests/styles/colors.test.ts`: WCAG 2 ratios, plus APCA (the
contrast method proposed for WCAG 3) for reading text, because WCAG 2
overstates the contrast of light text on dark.

| Role                                      | Hue, chroma | Light tone | Light contrast | Dark tone | Dark contrast |
| ----------------------------------------- | ----------- | ---------- | -------------- | --------- | ------------- |
| Page                                      | neutral     | 98         | n/a            | 6         | n/a           |
| Text                                      | neutral     | 10         | 16.4:1, Lc 100 | 90        | 14.3:1, Lc 88 |
| Scene headings, transitions               | 237.9, 42   | 40         | 6.1:1, Lc 78   | 80        | 10.9:1, Lc 72 |
| Parentheticals, title page                | neutral     | 40         | 6.2:1, Lc 79   | 76        | 9.7:1, Lc 65  |
| Faint text (page breaks, notes, boneyard) | neutral     | 45         | 5.1:1          | 55        | 5.0:1         |
| Caret                                     | 53.2, 58.9  | 45         | 5.1:1          | 70        | 8.1:1         |
| Selection                                 | 52.5, 30.3  | 85         | 1.4:1          | 30        | 2.0:1         |

- **Dark mode, after Material 3's dark theme:** dark gray rather than black,
  and off-white rather than white text. Pure black next to bright text causes
  halation (the text seems to glow and smear, worse with astigmatism).
  Near-white at full strength is glaring over hours, while tone 90 keeps
  contrast well above WCAG AAA (7:1). Accents are light and soft (tone 80),
  since saturated colors vibrate on a dark page.
- **Light mode as well as dark:** studies of reading on screens (Piepenbrock
  et al., _Ergonomics_, 2013 and 2014) found dark text on a light page gives
  better accuracy and proofreading at all ages, while dark mode suits dim
  rooms. So the palette has both and follows Obsidian's mode.
- **One hue for the script, one for you:** blue marks scene headings and
  transitions. Orange (hue 53) marks you: the caret and the selection. Blue is the usual selection color and was
  tried first (`#2d4960`); orange was chosen to match the caret and to keep
  blue for scene headings alone.
- **Character names aren't colored:** they take the text color
  (`--fn-character-color` defaults to `--fn-text-color` on the script tab,
  so a snippet that changes the text color moves names with it). Capitals
  and the 2" indent already mark a name, and a single accent keeps the
  page calm. Teal-green names (`#23695a` light, `#90d4c1` dark) were tried
  and dropped on 2026-12-09. Dialogue is never colored.
- **Why blue rather than teal-green for headings** (a teal-green Meadow
  palette, and Azure, Cyan and Teal hues, were compared and dropped): at the same tone the two
  have the same contrast, but under simulated deuteranopia (Machado et al., 2009) teal-green at tone 40 is indistinguishable from the tone-40 gray of
  parentheticals, and moves closer to the orange caret. Blue sits on the
  blue-yellow axis that red-green color blindness keeps, so it stays
  distinct from the grays and opposite the orange. Hue 237.9 at tone 40 and
  80 is already at the edge of the sRGB gamut, so no more vivid Sky exists.
- **Parentheticals in dark mode are tone 76:** tone 70 (`#ababab`) passes
  WCAG at 8.1:1 but gives APCA Lc 56, below the Lc 60 floor for reading
  text.
- **Faint text** is tone 55 in dark mode, not 50, so the `===` of a page
  break still meets WCAG AA (4.5:1); tone 50 (`#777777`) gave 4.1:1. Light
  mode uses tone 45 for the same 5:1.
- **Caret:** a step stronger than the accents (tone 70 in dark, 45 in light)
  because a one-pixel line needs more color to find at a glance.
- **Selection:** the caret's orange, muted (chroma 30.3), at Material 3's
  "container" tones: 30 in dark, so it reads as amber, and 85 in light,
  where tone 90 (1.2:1) was too close to the page. Text keeps 7.2:1 on it in
  dark and 11.6:1 in light. While selected, parentheticals keep 4.9:1 in
  dark; in light, headings and parentheticals drop to 4.4:1, and
  faint text in both modes falls below 4.5:1. That's accepted because a
  selection is temporary. `==Highlights==` keep the theme's color.
- **Pure gray, not tinted:** grays tinted with the heading hue were tried.
  The plugin colors only the script tab, so a tinted page clashed with
  Obsidian's gray panes around it.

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
- **Refreshing:** when a note becomes or stops being a script note
  (`fountain: true` added or removed),
  its reading view is rendered again (`obsidian/scriptViews.ts`), as the
  editor is rechecked. A script note's reading view is also rendered again
  each time its tab switches from editing to reading. _Why:_ Obsidian
  restyles only the sections whose own text changed, but a section's
  spacing depends on the blank lines above it and its lines on the names
  used elsewhere in the note, so an edit left other sections stale. _Cost:_
  a reading view kept open beside the editor still updates only the
  sections you edit until it's switched to again.
- **Turning the plugin on or off:** script notes' reading views are
  rendered again when the plugin loads and when it unloads
  (`obsidian/readingView.ts`). A reading view already open when the plugin
  is turned on would otherwise stay unstyled, and one open when it's turned
  off would run lines together: mixed blocks lose their `<br>`s when split
  into `fn-line`s, and only the plugin's CSS puts each on its own line. On
  unload the post-processor first stops styling, so the new render is plain
  whichever of the plugin's cleanups Obsidian runs first.
- **Blank lines:** Markdown turns blank lines into paragraph breaks, so
  reading view showed every gap as Obsidian's paragraph margin, smaller
  than a line, and two blank lines before a heading as one. Script
  sections instead lose their paragraph margins and get one line of space
  above for each blank line above them in the note (`blankLinesAbove` in
  `reading/scriptSection.ts`, applied as `--fn-blank-lines-above` × `1lh`),
  so the gaps match the editor's.
- **Spaces:** HTML collapses runs of spaces, so `INT.  KITCHEN` (two
  spaces) would show one. Script paragraphs keep their spaces
  (`white-space: pre-wrap`), as in the editor and PDF. The newline Obsidian
  leaves after each rendered line break is removed first, so it doesn't
  become a blank line.
- Reading view never has less styling than the editor, except for boneyard
  and note text (see [Not supported](#not-supported) and [Notes](#notes)). Like the editor, it shows text
  as typed: forcing characters (`@`, `>`, `<`) stay visible.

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
page wins (`author` and `authors` count as one field, as do `draft_date` and
`date`). Property names work in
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
- **Layout:** title, credit, author (`authors` also works), and source are
  centered on the page (not on the text block, which sits right of the
  page's center), starting about a third of the way down, with two blank
  lines between them. The title prints in bold capitals, however it's typed
  (the PDF's metadata and file name keep it as typed). Notes, copyright, and
  contact are stacked in the bottom-left corner, starting 1" from the
  page's edge, and revision and draft date in the bottom-right, ending at
  the text's right margin. Both end on the last line script text uses (line
  54, or 58 on A4), as in the Fountain recommendation. The positions follow
  professionally produced scripts (see
  [Element positions](#element-positions)); the bold title and the two
  blank lines are this plugin's choice, and both appear in those scripts. `Date` is used when there is no
  `Draft date`. Every other standard key prints. Two pairs share a place, so
  only one of each prints: `Draft date` over `Date`, and `Author` over
  `Authors`. The corner blocks keep one blank line between fields. Other
  fields print as typed (emphasis works, in the title too).
- **Values:** a field can be text, a multi-line block (`|`), or a list; each
  line or item prints on its own line. The title page has no page number.
- **Too much text:** the corner blocks stop a blank line below the
  centered block, and lines that don't fit are left off: the top of a
  corner block (its notes before its contact), and the end of the centered
  block. No warning is given; a title page that full is rare, and the PDF
  shows what was dropped.

## PDF export

- **Engine:** the plugin builds the PDF itself, so it controls pagination and
  works on mobile.
- **Writer:** `export/pdfWriter.ts` writes PDF 1.7 with no library. Each
  Courier Prime face the script uses is embedded once, whole (no
  subsetting: a face is 33 to 39 KB compressed, and subsetting is where
  most of a PDF library's code goes), as a `Type0` font with
  `Identity-H` encoding, so text is drawn as glyph IDs. A `/ToUnicode` map
  per face turns those back into text, so the PDF can be searched and
  copied. Details:
  - Glyph widths are the font's own advances (599.609 of 1000), not a
    rounded 600, so each glyph advances exactly as far as `textWidth`
    measures underlines and the start of the next run; rounding moved text
    by a fraction of a point.
  - A missing character draws glyph 0 (an empty box) and has no
    `/ToUnicode` entry, since glyph 0 stands for every missing character.
    The writer, which is where glyph 0 gets drawn, reports the missing
    characters for the export notice.
  - Title and author are plain literal strings when they're printable
    ASCII, otherwise UTF-16BE with a byte-order mark, so any title shows
    correctly in document properties.
  - TrueType has no stem width, so `/StemV` is estimated from the weight
    class (`10 + 220 × (weight − 50) / 900`); viewers use it only when
    they substitute a font.
  - Streams are deflated with the platform's `CompressionStream`. Obsidian
    mobile supports iOS 15, and Safari only has `CompressionStream` from
    16.4, so on older iPhones the PDF is written uncompressed: valid, but
    about 3.5 times larger (830 KB instead of 240 KB for 120 pages).
  - Every stream is compressed before any object is written, so objects
    are in the same order on every export. Only the random file `/ID` and
    the dates differ between two exports of the same text.
  - The tests read PDFs back with `tests/support/pdfReader.ts`, which
    knows only what our writer writes. `tests/export/pdfViewers.test.ts`
    also opens a 120-page export in pdf.js (Obsidian's PDF viewer), which
    catches a broken cross-reference table, and runs `qpdf --check`, which
    also catches wrong stream lengths that pdf.js silently works around.
    The qpdf test is skipped where qpdf isn't installed; CI installs it and
    sets `REQUIRE_QPDF`, so it can't be skipped there.
- **Format:** US Letter (the default) or A4, chosen with the **Paper size**
  setting; Courier Prime 12pt (10 characters per inch, 6 lines per inch),
  1.5" left margin and 1" top margin on both. The text block is the same
  6" (60 columns) on both papers, so every line breaks at the same word and
  the editor still matches the PDF line for line; A4's narrower page leaves
  a 0.77" right margin instead of 1". Letter has 55 lines per page and A4,
  which is 0.69" taller, has 59, keeping a bottom margin of at least 0.83"
  (`export/paper.ts`). Script text fills all but the last of them (54 on
  Letter, 58 on A4); the last line only ever holds a `(MORE)`, as in
  professionally produced scripts (see [Element positions](#element-positions)). _Why A4:_ writers outside North America print and
  submit on A4. _Why a setting and not the system language:_ the same script
  would then export with a different page count on different machines.
  The title page is unnumbered; the first script page is page 1 and shows no number; from page 2 on, the number (`2.`) sits top right, 0.5" from the top, ending at 7.25" from the page's left edge. `===` forces a page break.
  Scene headings and transitions print in bold capitals, and character
  names in capitals, whatever their case in the note.
- **Element positions** (from the 1.5" left margin): action and scene
  headings use the full 6"; character names start 2" in; dialogue starts
  1" in and is 3.5" wide; parentheticals start 1.4" in and are 2.5" wide;
  transitions are right-aligned to the right margin; centered text is
  centered. These match the editor's proportions. From the page's edge
  that is 3.5" for names, 2.5" for dialogue and 2.9" for parentheticals, as
  in professionally produced scripts (see
  [Element positions](#element-positions)). Transitions end at the margin
  (7.5"), not at 7.1" as in those scripts: a choice of look (see the same
  section).
- **Spacing:** consecutive lines of one element stay together, and elements
  are separated by exactly one blank line, however many blank lines the note
  has. Scene headings get two blank lines before them (the usual industry default),
  except at the top of a page.
- **Page breaks:** a block never leaves a single line alone: action and
  dialogue split only with at least two lines on each page, and a shorter
  block moves to the next page whole. A page never ends inside a word: a
  block splits only after a line that ends at a space, not after one
  broken at a hyphen or dash (`father-` / `in-law`), and a block with no
  such line in reach moves to the next page whole. _Why:_ a word split
  across pages reads as a typo, and scripts don't do it. A scene heading always has the start
  of the following block under it. A transition never starts a page: if it
  doesn't fit, it takes the end of the block before it along (at least two
  lines, following the usual splitting rules), or that whole block if it
  can't be split. Transitions in a row (`FADE OUT.`, then `THE END`) move
  together. _Why:_ a transition ends the scene above it, and alone at the
  top of a page it reads as the start of the next one. Dialogue never splits right after a
  parenthetical, prefers to split after a sentence ends, prints `(MORE)`
  under the first part, and repeats the character name with `(CONT'D)` on
  the next page (unless the name already ends with it, typed with a straight
  or curly apostrophe).
- **Emphasis:** `*italic*`, `**bold**`, `***bold italic***`, and
  `_underline_` print in the matching Courier Prime style; escaped markers
  (`\*`) print as plain characters. Underline uses the same rule as the
  editor (`fountain/emphasis.ts`), so `snake_case` is never underlined.
- **Forcing characters** (`.`, `!`, `@`, `>`, and `<` on centered text) are
  not printed.
- **Indented action** keeps its leading spaces (a tab counts as four), as
  Fountain asks and as the editor shows them, so an indented line breaks at
  the same word in both. Other elements are placed by their position and
  ignore indentation.
- **Scene numbers:** not supported. Fountain's `#1A#` at the end of a scene
  heading prints as typed; remove it from scripts brought in from other apps.
  Numbers belong to production, not drafting (see
  [future/production-features.md](future/production-features.md)).
- **Markdown content:** `%% %%` comments, `[[ ]]` notes, and `#` headings
  are left out, Markdown links `[text](url)` print their text, and embeds and images are
  dropped (a line holding only an embed disappears; a character whose
  only speech is an embed still prints its name). An inline comment
  leaves no gap: `Mara %%note%% waits.` prints as `Mara waits.`
- **Obsidian-only syntax:** `==highlights==`, `~~strikethrough~~`, and
  `` `inline code` `` print their text without the markers (and nothing
  inside code is treated as emphasis, a link, or a tag). Tags (`#draft`) and
  footnotes (`[^1]`, `^[note]`) are left out, except tags that look like a
  room number: ones that start with a digit (`#4B`) or are a single letter,
  alone or followed by digits (`#B`, `#C12`). In `INT. APARTMENT #B` that is a
  room far more often than a tag, so it prints. Strikethrough prints as plain text
  because Fountain has no strikethrough; delete text you want cut.
- **Unsaved text:** if the note is open in an editor, the export uses the
  editor's current text, so a change typed a moment ago is included even
  before Obsidian saves it. Title-page properties are read from that same
  text, not from Obsidian's metadata cache, which only catches up after a
  save; the cache is used only if the frontmatter can't be parsed.
- **Where to start it:** the command **Export to PDF** in the
  command palette (you can bind a hotkey), and the same item in a script note's
  right-click / "…" menu. It is not shown for non-script notes. There is no
  ribbon icon.
- **Progress:** a notice shows while the PDF is being built. Starting the
  same note's export again before it finishes does nothing.
- **Errors:** if export fails, a notice names the note and the reason; the
  details go to the developer console. If the PDF was saved but couldn't be
  opened, the notice says so and gives its path, so it isn't mistaken for a
  failed export. Error notices stay up 15 seconds, long enough to read.
- **Characters the font lacks:** Courier Prime covers Latin scripts only
  (no Greek, Cyrillic, CJK, arrows, or emoji), and the PDF prints anything
  else as an empty box. The editor shows those characters in a fallback
  font, so after export a notice lists them (the first ten, then a count).
  The PDF is still saved: the writer decides whether to change the text.
  _Why not a fallback font:_ bundling one for every script would multiply
  the plugin's size, and a screenplay is expected in Courier.
- **Accented letters:** the text and the title-page properties are
  normalized (Unicode NFC) before layout, so a letter typed as a base letter
  plus an accent counts as one column, as it prints.
- **Output:** saved next to the note as `<title> <YYYY-MM-DD>.pdf`, in
  local time. The title is the one on the title page, as plain text, with
  characters a file name can't hold (`/ \ : * ? " < > |`, and Obsidian's
  `# ^ [ ] |`) removed; with no title, the note's name is used. A name
  longer than 150 bytes is cut at the last word that fits, so the full
  file name stays within the 255-byte limit of common file systems. _Why the
  title:_ the PDF is the finished script, so it's named like its title page,
  not like the working note. The same plain title is the PDF's Title property. Another export on the same day becomes `… (2).pdf`, `… (3).pdf`,
  and so on, so nothing is overwritten. If another export takes the name
  between choosing it and saving (two notes with the same title exported at
  once), the next free name is used. The PDF opens after export, in the
  tab that showed this script's last PDF if it still shows it, otherwise in
  a new tab, so a PDF you opened in that tab since isn't replaced. _Why:_ proofing means exporting again and again, and each
  export used to leave another tab behind (on a phone, another page to go
  back through).

## Beat board

Plan a story as index cards before the script exists. A Markdown note with
`beats: true` in its properties opens as a board of cards, each with a title
and an optional description. The property is read as `fountain` is: its name
in any case, and only the checkbox `true`. A note with both `fountain: true`
and `beats: true` is a script, and the board stays off.

_Why:_ Obsidian's Canvas has the right feel but too much around it, and its
new cards aren't index-card sized. The Outline panel reorders headings but
shows no cards. Bases needs a separate note for every card. _Why in this
plugin:_ one install, and it shares the colors and how properties are read.

### Layout

- Cards stack in **columns**, side by side in story order: down the first
  column, then down the next. On a computer columns have a fixed width, set by
  the card size. The whole board scrolls both ways as one, and the column
  headers stick to the top. There is one layout: a note with no `#` is one
  unnamed column. _Why not columns that stretch, wrap, or scroll on their
  own:_ a card stays where you left it whatever the pane's width, and one
  board with one scroll is easier to follow.
- In a pane narrower than 600px (a phone), at the normal size, the columns stack into one list of
  full-width cards, 140 high so more fit on screen. Each column's header is
  a divider that sticks to the top until the next one reaches it, and
  **Add column** is at the end.
- A column's header is a badge as wide as its cards, 84px tall, in two rows:
  the column's name, and under it, muted, how many cards it has. Selecting the
  header swaps the count for its toolbar. _Why two rows:_ the toolbar never
  covers or moves a card, and a name gets the full width, at the cost of 40px
  of the board while scrolling. A long name ends in "…". Names are 1.3em against the cards' 1.1em
  titles, so a column reads as the level above its cards.
- Selecting a header outlines it and each card in its column, the same orange as
  a selected card, because moving or deleting the
  column takes them all. A tint behind the whole column and one outline around
  it were both tried on 2026-12-30 and dropped.
- The unnamed first column exists only while it holds cards (or the note has
  no `#`). While its last card is being dragged it stays, so the other
  columns don't shift under the card.
- A card has two sides, both tinted with its color, like colored index
  cards.
  The **front** shows the title, centered both ways in its color, wrapping
  and ending in "…" once it no longer fits (up to four lines, fewer on a
  phone or with larger text). Hovering a card shows no tooltip: Obsidian
  makes one from the label screen readers use, so `--no-tooltip` turns it off,
  except on the toolbar's buttons. A small muted lines icon in its bottom right
  corner says the back has text; it's hidden while you type. The
  **back** shows only the description, as tall as its text; an empty one
  shows a faint **Add description**, as an empty front shows **Add title**; both disappear once you're typing there, leaving just the cursor. _Why no title on the back:_ the order and
  color tell cards apart, and the description gets the room. A description
  too long for the card fades out at the bottom; it scrolls while you type
  in it.
- Both sides always keep the toolbar's 40px at the bottom clear, so the
  toolbar never covers or moves a card's text.
- The board shows one side of every card, the fronts at first. Only one
  card can show the other side: the selected one. It
  turns back when typing in it stops (even though on a computer it stays
  selected) or when it's deselected. A new card starts on its front, by the same rule.
- Sides change with a crossfade of 150 ms (instant when the device is set
  to reduce motion). _Why not a 3D flip:_ it needs a wrapper around each
  card, clashes with the transforms that place and drag cards, and iOS
  renders text badly during it.
- **Empty spots:** every column has the same rows, down to one row past the
  longest column, and a row with no card in it shows an empty spot: a dashed
  outline the size of a card. Every spot looks the same, on computers and
  phones: faint, so a big board stays calm, with nothing in it. Pointing at one
  brightens it and shows a plus, and, if a card is below it, a gray up arrow in
  the bottom right corner (**Move cards up**). While a card is dragged
  they all brighten. _Why nothing at rest:_ at first some had a plus, some an x,
  and some nothing, which on a phone, with no hover to explain it, was only
  confusing. In the stacked list, where there are no rows to line up, a spot is a
  strip 44 high, and only one shows below a column's last card. Empty spots
  aren't in a column's count. _Why:_ until 2026-12-30 a gap was placed by hand,
  selected, and moved like a card. With spots everywhere there's nothing to
  make first, and cards go where they belong. An empty board is one column
  with one spot, so it needs no hint.
- Only spots with a card below them are in the note. The rest are drawn, so a
  long column doesn't fill the note with blank headings. Spots left at the
  end of a column in an older note are taken out by the next change to the
  board, never by opening it.
- After the last column a muted plus in a dashed outline as wide as a column
  and half the pane tall (in the stacked list, the size of a card) adds an empty
  column (**Add column**). _Why so tall:_ its shape says it adds a column, not
  a card.
- **Card sizes:** small (230 by 140), normal (300 by 180), and large (460 by
  276), with text at 0.9, 1, and 1.3 times the normal size. `-` and `=` (or
  `+`) step through them, and the header has an icon for each, with the one
  shown highlighted: nine boxes, four boxes, and one, so fewer boxes means
  bigger cards. There's no pinching. _Why
  fixed sizes and not a zoom:_ a zoom shrinks the text with the cards until
  it can't be read, while each fixed size is chosen to be readable. Small
  stops at 230 because the toolbar's five colors need 228.
- A pane narrower than 600px has two sizes: normal is the stacked list, and
  small puts the columns side by side, scrolling sideways. On a phone one
  header icon, **List or columns**, switches between them. _Why:_ in one long
  list the story's shape can't be seen, and moving a card between acts means
  a long drag.
- Resizing keeps the selected card where it is on screen, or the card nearest
  the middle when none is selected or it's out of view, and moves it only
  as far as needed to show it whole. Cards jump to their new size instead of
  sliding. It stops typing, isn't an undo step, and isn't saved: a board
  always opens at normal, as it always opens on the fronts.
- Nothing else is on the board: no arrows between cards, and no
  resizing one card on its own.

### Using it

- **New card:** **+**, `N`, or the plus in a card's toolbar adds a card after the selected one, in its color,
  a sky card at the top of the column if a header is selected, or a sky card
  at the end of the last column if nothing is. Clicking an empty spot, or `N`
  or Enter on a selected one, starts a card there, in the selected card's color
  if that card is in the same column, and sky otherwise.
  You're typing its title at once, keyboard up: a card you touch is a card
  you're typing in. It fades in where it belongs (180 ms), or appears at
  once when the device is set to reduce motion. A new card left blank goes
  back to being an empty spot, so a stray click leaves nothing behind.
- **Pushing down:** a card added or dropped where another one is pushes it and
  those below down, but only until an empty spot takes up the shift, so the
  rows under that stay lined up.
- **Opening and closing a spot:** `G`, or the down arrow in a card's toolbar (**Move cards down**),
  opens an empty spot below the selected card (`G` on a selected header, at the
  top of its column) and selects it, pushing the whole rest of the column down
  a row. Below a column's last card it does nothing, as the spots there are
  already empty, and the arrow is hidden. A spot with a card below it can be
  closed, which moves the cards below up: point at it and press its up arrow,
  press Delete while it's selected, or tap it and press the up arrow on the blank
  card that opens. That last way is the one for phones. The up arrow takes the
  down arrow's place only on a new card with no text yet, and if that card pushed
  others down, it puts them back. That card's trash can only empties the spot.
  _Why an arrow and not a trash can:_ nothing is lost, cards only move, so red
  is kept for what really goes away.
  It happens at once, with no question or notice. A spot is selected with the
  arrow keys, which turns its dashes orange. It can't be dragged, flipped, or
  colored.
- **Columns:** a header works like a card. One tap or click selects it, with the
  orange outline and a toolbar holding a pencil, add before, add after, and a red trash can at
  the far end, and never
  brings up the keyboard. The pencil, Enter, or a double-click types its name;
  Enter, Esc, the pencil again, or a click elsewhere on the header stops and
  leaves it selected. _Why not type on one click:_ that was the rule until
  2026-12-30, but it made cards and columns work differently, and the header is also what you drag to move a column. The toolbar appears under the pointer, so it ignores the second click of a double-click, which would
  otherwise delete the column. A column with no name is called
  **Column 1**, **Column 2**, and so on, by its place on the board. That
  name isn't written in the note, so opening a board never changes it, and
  the numbers stay in order when a column is added or deleted. Naming the first column of cards that have no `#` above them
  writes one there; clearing that name before you stop typing takes it out
  again. **Add column** adds one at the end, add before and add after put one beside
  the selected header's column, and `Shift+N` adds one after the selected card's
  or header's column, or at the end if nothing is selected. Each starts typing
  the new column's name. In the stacked list the two icons turn to show above
  and below. A column added before cards that have no `#` above them also
  writes a `#` for those cards, so they stay a column of their own; so does
  adding a column to an empty board, which then has two. Deleting a column deletes its cards and empty spots too, along with its `#` line
  and the hidden text under it, as one undo step, and the notice says how many
  cards went. _Why:_ the outlined cards say they go with it. Until 2026-12-30
  they joined the column before. Nothing is selected afterwards, so pressing
  Delete again can't take the next column. An empty board's one column has no
  trash can. Cards that a comment left open in its name had hidden come back.
- **Moving a column:** drag it by its header (on touch, hold first), or press
  `Alt/Option`+Left or Right on a selected header. The header follows the
  pointer while the column's cards fade in place, and an orange line shows where
  it will land. Dropping it moves its cards, empty spots, and hidden text with it, as
  one undo step; Esc puts it back. Near the board's sides the board scrolls, but
  only sideways: the header is already at the top edge. The buttons and a name
  being typed don't start a drag. If the cards with no `#` above them stop being
  the first column, a `#` is written for them. It's off in the stacked list,
  where columns aren't side by side. _Why a line and not columns sliding aside,
  as cards do:_ whole columns shifting under the pointer is too much movement.
- **Rows:** a strip down the left edge numbers each row, down to the last one
  with a card. It stays put when the board scrolls sideways, as the headers do
  when it scrolls down. A number works like a header: one tap or click selects
  it, outlines the row's cards, and swaps the number for its buttons (add
  above, add below, and a red trash can), so they cover nothing. Dragging it, or
  `Alt/Option`+Up or Down, moves the whole row, with an orange line showing where
  it will land. Deleting a row takes its cards, closes it up, and asks first if
  it has any. `N` on a selected row fills its first empty spot. Left from a card
  in the first column selects its row, and Right from a row its first card.
  Each is one undo step. The last row has no add below, as the row under it is
  already empty. A number is only the row's place, so nothing about rows is in
  the note. The stacked list has no rows, so it has no strip.
- **Selecting:** one tap or click selects a card, with an orange outline
  (the caret's color) and its toolbar, and never brings up the keyboard.
  Tapping the empty board deselects. On a computer a click never scrolls the
  board, or the second click of a double-click would land on another card; on
  a phone a tap brings the whole card into view. _Why:_ when every tap typed, a card
  couldn't be touched to move, color, or delete it without the keyboard
  appearing; before that, typing or selecting depended on where the card
  was tapped, which was hard to predict.
- **Typing:** the pencil in the toolbar, Enter, or a double-click (on a
  computer) types on the side shown: the title on a front, the description
  on a back. While typing, a click in the text moves the cursor; a click
  elsewhere on the card, Esc, or the pencil again stops typing and leaves
  the card selected. Enter in the title also stops typing. On a computer,
  so does Enter in the description, and `Shift+Enter` or `Cmd/Ctrl+Enter`
  starts a new line in the description. On a phone or tablet, whose
  keyboard has neither, Enter in the description starts a new line. Tab, or
  the flip button, flips the card and moves to the other field. A title is
  one line in the note, so it can't hold a line break: pasted ones become
  spaces. A title too long for the card scrolls while you type in it, with
  no scroll bar.
- **Arrows:** Up and Down stay in the column, and Up from its first card selects the header. Left and Right select the card
  or empty spot in the same row of the next column that has cards, or its last card.
  `Alt/Option` + arrows move the selected card the same way, but into the very next column, empty or not. From a header, Down selects the
  first card, and Left and Right the next header, empty columns included.
- **Selected header:** Enter types its name, Delete or Backspace deletes the column and its cards, and Esc deselects.
- **Selected card:** Enter types on the side shown, `F` flips it, Delete or
  Backspace deletes it, `1` to `5` color it, and Esc deselects.
- **Toolbar:** a slim strip along the selected card's bottom edge, on both
  sides and on phones (never on hover), holds the pencil, the color dot,
  flip, add card, move cards down, and a red trash can at the far end. On small
  cards the buttons narrow from 44px to 37px so all six fit. The pencil shows orange while
  you type. Its buttons keep the cursor where it is, so the phone keyboard
  stays up. The dot swaps the toolbar's buttons for the five colors;
  picking one doesn't move or add the cursor.
- **Flip all:** a small round button stacked above **+**, or `Shift+F`,
  puts every card on the other side. It lasts while the pane shows the
  board: reopening the note, **Show as text**, or a restart goes back to
  the fronts. It isn't saved and isn't an undo step. The floating button
  is hidden on an empty board; the header icon on phones and tablets
  stays, because Obsidian's view actions can't be hidden, and does nothing
  there. A board that empties goes back to the fronts.
- **On phones and tablets** New card and Flip all are icons in the board's
  header instead of floating buttons. _Why:_ Obsidian's mobile app floats
  its own controls (new note on the right; tabs, search, and back on the
  left) over the bottom of every view, on top of ours. The header is
  Obsidian's public place for a view's actions, so nothing covers it.
- **Moving:** drag with a mouse. On touch, hold for 220 ms and then drag, so
  a quick swipe still scrolls. The other cards slide aside as it moves, and a dashed
  outline shows where it will land: in the card's own color. On an empty spot
  it fills it and nothing else moves; reordering cards within a column leaves
  no hole. The rows don't grow while dragging, so the board can't scroll down
  forever. The board scrolls when the card nears any of its edges. Picking a card up
  doesn't scroll the board, and on touch the edges scroll only once the
  finger moves, so a card held and let go stays where it was. Dragging past the last
  column (in the stacked list, below it) puts the card in a new column there, in the
  same undo step; dragging back takes the column away again. Esc while
  dragging puts the card back. A dropped card ends up selected, with no
  cursor.
- **Undo:** `Cmd/Ctrl+Z` while no card is being typed in undoes the last
  step: a typing session (from the first keystroke to Esc or leaving the
  card or the column's name), a new card or column, a deletion, a move, or a
  color. Each step keeps a
  snapshot of the whole board, up to 100. While typing, `Cmd/Ctrl+Z` is the
  text box's own undo. Any change to the cards from elsewhere (sync, another
  pane, the text view) clears the history, so undo can never overwrite it.
  A change only above the first card or column (a plugin stamping a property) keeps
  the history, and undo keeps the new text there.
- **Redo:** `Cmd/Ctrl+Shift+Z` puts back the step undo took away, under the
  same conditions as undo. Any new step, or a change to the cards from
  elsewhere, forgets what was undone. While typing it's the text box's own
  redo. _Why:_ one undo too many after typing a description threw that
  whole typing session away with no way back.
  It's routed through the view's keyboard scope, and only acts while focus
  is on the board (not, say, in the tab's title) and no card is being
  dragged.
- **Deleting:** the trash can and the Delete key ask first, on computers and
  phones: **Delete "Title"?**, with **Cancel** and **Delete** (Enter deletes,
  Esc cancels). A blank card and a column with no cards go at once,
  since nothing is lost. A deleted card leaves an empty spot, and so does one
  moved to another column. _Why not close up:_ one delete would knock every row
  below it out of line. A second Delete closes the spot. If the note changes while it's asking, nothing is
  deleted. _Why ask:_ until 2026-12-30 nothing did, but a column now takes its
  cards with it, and cards ask too so both are safe. Then a notice says **Deleted "Title"** with an **Undo** button for 10 seconds.
  The button undoes the deletion only while it's still the last change
  to the board; after anything else, it does nothing. _Why:_ a phone has
  no `Cmd/Ctrl+Z`, so without it one tap on the trash can lost a card and
  its description for good. A notice was chosen over an Undo icon in the
  header (crowded, and it can't hide when there's nothing to undo) and, at the time, over asking first.
- **Saving:** every change asks Obsidian to save (`requestSave`, its usual
  debounce, as in the editor). While a card is being dragged, a save writes
  the order from before the drag, so a cancelled drag never reaches the
  note.
- **Changes from elsewhere:** the board shows the note's new text. A drag
  in progress is dropped where it started. While you type in a card, the
  card keeps what you typed if the change left that card as it was when
  you started or as it was last saved (a plugin that stamps a property on
  each save changes only the frontmatter); otherwise typing stops, no card is
  left selected (so a stray Delete can't remove one), and the card shows
  the new text. The last saved version is compared in the form the note
  holds it, with the title trimmed and blank lines around the description
  dropped. Typing a column's name follows the same rules. Among identical cards, the one nearest the
  card being typed in is taken to be it.

### Card colors

| Color  | Light     | Dark      | Light tint | Dark tint | From                                                                        |
| ------ | --------- | --------- | ---------- | --------- | --------------------------------------------------------------------------- |
| Sky    | `#00658d` | `#83cfff` | `#e9f6ff`  | `#313c43` | Scene headings                                                              |
| Orange | `#a85300` | `#ff8e33` | `#ffebda`  | `#433225` | The caret                                                                   |
| Green  | `#23695a` | `#90d4c1` | `#ebf7f4`  | `#323d3a` | The names color tried and dropped (see [The Sky palette](#the-sky-palette)) |
| Yellow | `#534600` | `#f5d327` | `#fdf7d8`  | `#423d23` | New: hue 98, chroma 60, tones 30 and 85                                     |
| Purple | `#9f38cc` | `#d575ff` | `#f7e6ff`  | `#3d2e43` | New: hue 320, chroma 75, tones 45 and 65                                    |

- All five work the same way, sky included: a colored title on a card
  tinted with the color. The title uses the shade for the mode. The tint is
  the dark-mode shade mixed into the card, 18% in light mode and 15% in
  dark mode; the dot uses the dark-mode shade in both, because yellow dark
  enough to read on white looks brown. _Why a tint:_ a colored bar across
  the top looked heavy and clashed with the selection outline.
- Titles, description text, muted text, and the trash can stay readable on
  every tint in both modes (titles and muted text WCAG AA, descriptions
  AAA; checked in `tests/styles/colors.test.ts`).
- Red is left out: it means delete. Sky and green are the closest pair,
  especially with blue-yellow color blindness, so each swatch is also named.
- The outline is orange whatever the card's color.
- The **Script colors** setting doesn't affect the board: all five colors
  stay, sky included.
- The board, card, and color values are `--fn-board-background`,
  `--fn-card-background`, `--fn-card-<color>` (titles),
  `--fn-card-<color>-mark` (dots), and `--fn-card-<color>-tint` (cards), set
  like the script colors.

### The note

The board is a normal note: search, links, tags, properties, and templates
work on it, it syncs like a script, its text can be edited directly, and
it's still readable without the plugin.

```markdown
---
beats: true
---

# Act One

## Mike hates his software

He loses a page to autoformatting.

# Act Two

## He builds his own %%orange%%
```

- Each `#` line starts a column, and its text is the column's name; a bare
  `#` is a column with no name. The cards under it, up to the next `#`, are
  the column's. Cards above the first `#` form a first column with no name,
  so a note with no `#` is one unnamed column. _Why `#`:_ cards stay `##`,
  so boards made before columns still work, and Obsidian shows a note's
  file name as its title, never a `#` line. `##` columns with `###` cards
  were rejected because they would break those boards.
- Text between a `#` line and its first card is kept in the note and not
  shown on the board. Renaming a column rewrites only its `#` line.
- Each `##` heading (up to three spaces in, as in Markdown) is a card's
  title. A card owns everything up to the next `#` or `##`: its description
  is that text, raw, shown and edited as plain text on the card, `###`
  lines, lists, and embeds included. Blank lines around it aren't shown.
  Moving a card moves all of its text.
- A heading inside a fenced code block, a `%% %%` comment, or the
  frontmatter isn't a card or a column. Setext headings (a line underlined with `---`)
  are description text.
- **Nothing is lost:** frontmatter, anything above the first card or
  column, and the text under a `#` line are the only text the board doesn't
  show, and they're written back exactly. A card or column the board didn't
  change keeps its exact text (`parseBoard` keeps each one's `source`), so opening a board without changing it doesn't change
  the file, and moving a card doesn't reformat it. A card that was edited
  is written in the usual form: `## Title`, a blank line, the description,
  a blank line. No positions or IDs are written.
- **A typed `## ` line splits the card,** and a typed `# ` line starts a
  column there: once typing stops, the board
  reads itself back from the text it would write (`normalizeBoard`), so
  the board always matches the file. The same goes for a code fence or
  comment opened in a description: the cards after it become part of it,
  as they are in the note, and undo brings them back. There is no escaping.
  If the text above the first card leaves a comment or fence open, a new
  card is inside it too, so it becomes part of that text once typing stops:
  nothing is lost, undo takes it back out (each undo step keeps the text
  above the first card as well as the cards), and the board stays empty
  until the comment or fence is closed in the text view.
- **An empty spot** with a card below it is a `##` heading with nothing but `%%gap%%`, read and hidden like
  a color. If a title or description is written on one, it's shown as a sky
  card, so no text is ever hidden, and its text in the note stays as it was.
- **No title** is written as a bare `##`.
- **Color** is a marker at the end of the heading: `%%orange%%`, the
  color's name in lower case (read in any case). Sky, the default, has no
  marker. _Why a comment:_ it's the lightest choice; Obsidian hides it in
  reading view even without the plugin, and other Markdown apps show it as
  readable text. In the note's text view the plugin colors each card's `##`
  heading to match (`editor/cardHeadingColors.ts`).

### In Obsidian

- **View:** a `TextFileView` (`obsidian/beatBoardView.ts`), which loads and
  saves the note and reports changes made elsewhere.
- **Opening as a board:** Obsidian picks a view by file extension, before
  it reads properties, so a note opens in the text view first. One rule
  then decides: whenever a note with `beats: true` shows in the text view,
  the plugin switches that pane to the board (`leaf.setViewState`, keeping
  the pane pinned if it was). It's checked each time a note opens, a pane
  changes, or Obsidian finishes reading a note's properties, so a big note
  switches as soon as its properties are read, and adding `beats: true` to
  an open note switches it at once. The board's header has **Show as
  text**, and the text view of a board has **Show as beat board**. Text
  lasts only while that pane shows the note and it stays a board; after
  that, the rule applies again. A switch asked for while the pane is still
  switching runs once that switch ends. Nothing is remembered. _Why one rule:_ deciding
  once per opening let a big note stay as text when the check came at the
  wrong moment, until another file was opened.
- A board whose note loses `beats: true` (or gains `fountain: true`) goes
  back to text, and so does a board restored at startup for a note that's
  no longer a board. When the plugin is turned off, open boards go back to text
  rather than closing.
- **Command:** **Make this note a beat board** adds `beats: true` and shows
  the board. It's offered only for Markdown notes that aren't scripts or
  boards already. Text already in the note stays as it is: a `#` line
  becomes a column with the text under it hidden, and text above the first
  heading isn't shown.
- Clicks and keys are checked with a duck-typed element test
  (`beats/domElements.ts`) rather than `instanceof`, because a board in a
  popout window has that window's element classes.
- Not in this version: column colors or
  descriptions, reordering a script's scenes from cards, free placement, links
  between cards, and turning beats into scenes.

## Architecture

```
src/
  main.ts       Plugin entry: loads settings and registers everything. Wiring only.
  fountain/     Pure logic, no Obsidian or DOM imports: the classifier and its
                incremental update, Markdown regions, inline text and emphasis,
                the title page, capitals, and the script-note rule.
  beats/        The beat board, no Obsidian imports: reading and writing cards and
                columns, the board's cards, undo and typing sessions (`BoardModel`, no
                DOM), the column layout, which view a pane should switch to
                (`paneSwitch`), and the board itself (`BeatBoard`, DOM only), with
                dragging in `itemDrag`, what's shown while a card or column is
                dragged in `dragPreview` and `columnDragPreview`, the
                column headers and the Add card and Add column controls in
                `columnControls`.
  editor/       CodeMirror only, no Obsidian imports: decorations and capitals on
                Enter. Asks a host-supplied predicate whether a note is a script.
  reading/      DOM and Obsidian's DOM helpers (createSpan, setCssProps), no other
                Obsidian imports: styles a rendered reading-view block.
  export/       PDF export, all pure but pdf.ts: layout and pagination on a grid,
                the title page, line breaks, file names, the TrueType reader, the
                PDF writer, and which tab shows each export.
  fonts/        The bundled font files, imported only when first needed.
  settings/     Saved settings → validated settings, with defaults, and the store
                that applies a change only once it is saved.
  obsidian/     The Obsidian adapters: commands, the file-menu item, the settings
                tab, editor and reading-view registration, tab classes, and the
                one definition of a script file and the events that change it.
assets/fonts/   Courier Prime and Atkinson Hyperlegible Mono (SIL Open Font License).
tests/          Vitest: the pure modules, the editor fields, reading view and the beat
                board (happy-dom), and the PDF writer, read back and checked with
                pdf.js and qpdf.
```

**The page model.** Layout works on a monospaced grid: a page is 55 rows (59 on
A4, the last kept for `(MORE)`) of 60 columns, and every line is placed at a row and column. Courier Prime is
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
- **Restyle only around an edit.** Classifying the whole script on every
  keystroke took 4 to 7 ms on 90 to 180 page scripts, so the editor
  restyles only the passage an edit can affect (`fountain/reclassify.ts`),
  about 0.1 ms. A line's kind depends on its neighbours and on whether a
  comment or code block is open at that point, and neighbours stop
  mattering at a blank line. So the editor keeps, for each line, its
  classification and what is still open at its end. After an edit it
  classifies again from the blank line before the edit to the first blank
  line after it where what is open matches what was open there before the
  edit; everything past that point is unchanged and its decorations are
  only moved. An edit in the frontmatter or the title page (the script's
  first block), or anywhere while the frontmatter is unclosed, restyles the
  whole script, since those change how every line reads. So does an edit
  that adds or removes a [known name](#character-names) (the editor counts
  each name's uses, so it knows when the last one goes), since any line in
  the note might match it; editing a name that's already used elsewhere
  doesn't. Randomized tests
  check after every edit that the result matches classifying from scratch,
  for both the classifier and the editor's decorations. Reading view and the
  PDF still classify the whole note: they run once per render or export,
  not per keystroke.
- **Timings:** `npm run bench` times keystrokes and export on 90 to 180 page
  scripts. It is kept out of `npm test` so speed never fails CI.
- **One definition of "script note".** `obsidian/scriptFiles.ts`
  (`isScriptFile`) is the only place that decides it, and every feature
  asks it. `obsidian/scriptStatus.ts` is the only list of events that can
  change the answer, so the editor and the tab class can't drift apart. A
  recheck that finds the status unchanged keeps the editor's decorations
  as they are. A rename or frontmatter change rechecks only the editors
  and tabs showing that note; Obsidian reports one for every saved file, so
  rechecking every editor each time would wake all of them for nothing.
  Opening a file rechecks every editor, since an editor may have just
  switched notes. Frontmatter comes from Obsidian's metadata cache, so adding
  `fountain: true` takes effect once Obsidian has parsed the change (a moment
  after typing), not on the keystroke itself.
- **Namespaced CSS.** All classes start with `fn-`, so they don't collide with
  themes or other plugins.
- **No comments in code.** Names and tests say what the code does; the why
  lives in this file.

## Tooling

- TypeScript in strict mode, bundled with esbuild into a single `main.js`.
  Obsidian, CodeMirror, and Lezer modules are external, so the plugin uses the
  copies that ship with Obsidian (CodeMirror breaks if two copies are loaded).
- The `.ttf` files are inlined into `main.js` as bytes
  (esbuild's `binary` loader), because an Obsidian plugin ships only
  `main.js`, `manifest.json`, and `styles.css`. `vitest.config.mjs` loads
  `.ttf` the same way, so tests use the real font module.
- **Bundle size:** `main.js` is about 600 KB, mostly the fonts, which are
  shipped unmodified, as their licenses ask of files that keep the name.
  There are no runtime dependencies (see [Bundle](#bundle)).
- **Fonts and the PDF code load when first needed:** `obsidian/pdfExport.ts`
  imports `export/pdf.ts` and Courier Prime with `import()`, and
  `obsidian/editorFont.ts` imports Atkinson Hyperlegible Mono the same way
  when a script note first shows. esbuild keeps these in the one `main.js`
  but runs them only when called, so the fonts' base64 (about 450 KB) is
  decoded on first use, not at every Obsidian launch. _Cost:_ the editor font arrives a moment later the first time a script
  shows, which a font loaded with `FontFace` did already.
- No Node type definitions are loaded (`"types": []`), so code in `src/`
  can't use Node APIs by accident: the plugin must run on mobile.
- **No regex lookbehind** (`(?<=…)`, `(?<!…)`): iOS before 16.4 can't parse
  it, and one such regex stops the whole plugin loading there. Obsidian's
  community directory flags it. Patterns check the character before a match
  by capturing it, or the last character of a span by matching it, instead.
- **Settings use Obsidian's declarative API** (`getSettingDefinitions`,
  1.13+), so they show in Obsidian's settings search.
- Vitest for unit tests, ESLint (typescript-eslint, type-checked) for linting,
  and Prettier for formatting.
- GitHub Actions runs format check, lint, typecheck, tests, and build on every
  push and pull request, with qpdf installed to check exported PDFs.
- Node version pinned in `.nvmrc`.
- `npm run build` and `npm run dev` copy the plugin into the vaults listed in
  `.env`. `npm run check` builds without copying (`--skip-vaults`), so
  checking unfinished work doesn't send it to your phone.

## Decisions

What was tried, changed, or weighed, by topic. The sections above hold the
current rules.

### Beat board

Scoped on 2026-12-28 with a clickable prototype, reviewed the same day, and
built after. Weighed and not chosen:

- **A file type of its own (`.beats`):** it would open as a board every
  time, with no switching, but Obsidian doesn't index such a file and can't
  open it without the plugin. It's the fallback if opening by property
  proves unreliable, and could reuse the cards and the format.
- **A board block inside a note:** cramped on a phone, and each edit
  redraws the block.
- **Cards drawn inside the editor:** dragging would fight with text editing.
- **Building on Canvas:** it relies on undocumented internals.
- **A colored span as the color** (`<span style="color:…">`): noisy as
  text, and one fixed color can't suit both light and dark mode.
- **A tinted band behind colored titles:** sky cards had none, so the five
  colors didn't work the same way.
- **A second tap to start typing:** tried in the prototype and rejected.
  Typing on one tap was then tried on the built board and dropped on
  2026-12-28: a tap selects, and the pencil, Enter, or a double-click types.
- **New cards always sky:** the rule until 2026-12-29. A new card now takes
  the selected card's color, so a run of cards in one color needs no
  recoloring.
- **Undo:** whole-board snapshots, because they're simple. If
  `Cmd/Ctrl+Z` turns out not to reach the board reliably, the fallback is
  to ship without undo and ask before deleting a card. Phones got the
  [delete notice](#using-it) on 2026-12-28, after a review found they had
  no way to undo at all.

### Marking script notes

Weighed on 2026-12-08. Script notes were first marked by folder
(`Scripts/`, any depth), which forced a script folder into every project
and needed `fountain: false` for outlines kept beside the script. The
other options:

- **`Title:` as the first line** (the Fountain title page) is native
  Fountain, but other notes start that way too (book notes), scripts
  without a title page would need one, and a title kept in properties
  couldn't count. Above all, Obsidian keeps no text in memory, only
  frontmatter, so the file list's right-click **Export to PDF** would need
  the plugin to read and index every note.
- **`cssclasses: screenplay`** (Obsidian's built-in property) would make a
  styling property also decide what can be exported.
- **A tag** reads as a topic, not a file format, and a tag in the body is
  screenplay text.
- **The `.fountain` extension** loses Obsidian's properties, backlinks and
  tag indexing, and clashes with other Fountain plugins that claim it.

### Phone layout

Three layouts were compared side by side at phone widths on 2026-12-08:
the page's proportions scaled down, a phone layout used by other Fountain
apps (dialogue at 8 running to the margin, names at 12), which was the
first compact layout, and the even steps of 4 now used.

### Element positions

Changed on 2026-12-11. Character names were 2.2" in from the left margin
(3.7" from the page's edge) and parentheticals 1.6" (3.1"), the figures
given by many formatting guides, which date from typewriters. Names looked
pushed right of their dialogue. Seventeen professionally produced
screenplay PDFs were measured, mostly studio scripts published for awards
in 2023 to 2025. The recent ones agree: action at 1.5", dialogue at 2.5"
and 35 characters wide, parentheticals at 2.9" and 25 wide, and names at
3.5". Older ones use other margins but keep a name 1" right of its
dialogue. Dialogue already matched; names and parentheticals moved two
columns left.

The same scripts were then checked for the rest of the page. Top margin,
line height, and two blank lines before a scene heading already matched.
Two things didn't:

- **Transitions** are right-aligned in all of them but end at 7.1" from
  the page's edge (column 56), not at the 7.5" margin. Ours ended at the
  margin, four columns further right. They were moved to 7.1", then moved
  back the same day: in practice the only transition in most of these
  scripts is `THE END`, and it looked better ending flush with the
  text's right edge than four columns short of it. Page counts and line
  breaks don't depend on it.
- **Page length:** their first line sits where ours does, 1" down, and the
  page has room for 55 lines, but script text never goes past line 54
  (58 on A4). The 55th line held only `(MORE)`. Ours let any text use it,
  so pages held a line more and page counts came out about 2% short.

Title pages and page numbers were measured next:

- **Page numbers** are `2.`, 0.5" from the top, with none on the first
  script page, as ours were, but they end at 7.25" from the page's edge
  in most of the scripts. Ours ended at the 7.5" margin.
- **Title pages** center on the page (4.25" in most, 4.37" in a few). Ours
  centered on the text block, 4.5", so the title sat right of center. The
  bottom-left block starts at 1" from the edge in most, not at the 1.5"
  margin, and the corner blocks end around 9.6" to 10", above the line
  script text stops at. The title is bold or underlined capitals (both are
  common), with none to three blank lines between fields.
- **Centered text** in the script (title cards, dates, `PART ONE`)
  centers on the text block, at 4.5", in three of the four scripts that
  have it, as ours already did; the fourth sits about 0.35" further left.
  So the title page centers on the page and script text on the text block.

Most of those scripts hang a parenthetical's `(` one column left of its
text, so a wrapped second line starts at 3.0". That was left out: it shows
only on a parenthetical longer than one line, which is rare.

### Fountain notes

Changed on 2026-12-11. `[[ ]]` in a script note was an Obsidian link, and
the PDF printed its text; the docs said to rewrite a brought-in script's
notes as `%% %%` first. A review found that this leaked notes into PDFs
whenever that step was missed, and that it broke the goal of a note that
reads as Fountain anywhere. A warning at export was weighed and dropped as
a patch on the wrong default, and so was treating only links to missing
notes as notes: the PDF would then change with what else is in the vault.

### Bundle

On 2026-12-09 our own TrueType reader and PDF writer replaced pdf-lib and
fontkit ([plan](future/pdf-writer.md)): `main.js` went from 1,822 KB to
451 KB (before the editor font was bundled), a 90-page PDF renders in 18 ms
instead of 171, and the files are smaller (237 KB instead of 325 for 120
pages), with the same output pixel for pixel. pdf-lib was last released in
2021, and its main extra, font subsetting, isn't worth the code for one
monospaced font. jsPDF, the maintained alternative, would add about 409 KB
and renders about 3 times slower; its subsetting saves about 55 KB on a
180-page PDF.

### Editor font

Chosen on 2026-12-11 over Courier Prime Sans (thin strokes, small
lowercase), the editor font before. The test was legibility first, then a
character width the column can count exactly. Atkinson Hyperlegible Mono
is 0.632 em wide with a 0.496 em x-height. The others measured: IBM Plex
Mono (runner-up, four static faces), Source Code Pro (least gain),
JetBrains Mono (reads as a code font), Intel One Mono (smaller x-height),
Geist, Red Hat and Roboto Mono, and Fira and DM Mono (no italic or bold).

Any width works when `--fn-char-width` is exact, but it must be exact:
Roboto Mono's 1229/2048 em, a hair over 0.6, let a 60-character line wrap
a word early. Scaling Atkinson to 0.6 em (`size-adjust: 94.94%`) was tried
and dropped: the text is 5% smaller and line breaks gain nothing. It lacks
Cyrillic, Greek, and a quarter of Latin Extended-A; in English it covers
everything Courier Prime does but µ, ′ ″ and rare letters.

### Line breaks

Measured on 2026-12-11 in headless Chrome with CodeMirror's wrapping CSS:
for each test word, the column's edge was put at every position inside it,
to see where the browser splits the word rather than breaking at the space
before it. The results are the cases in `tests/export/lineBreaks.test.ts`.
Before this the PDF broke only at spaces, so a hyphenated word at the end
of a line broke differently in the editor. Breaking only at spaces in the
editor too would need CSS that doesn't exist, or hyphens swapped for
non-breaking ones. A check of 3,000 generated paragraphs at 60 and 35
characters, rendering each in Chrome and wrapping it with
`export/styledText.ts`, found no difference; with CodeMirror's
`break-spaces` it found differences at once.

## Later

- A line holding only a `[[note]]` or `%% %%` comment ends dialogue, while
  other Fountain apps carry the dialogue on past a note.
