# Fountain Nib

Write screenplays in [Fountain](https://fountain.io/syntax) in a carefully tuned
editor with an accessible dark theme, formatting as you type, and a PDF export
that matches its line breaks. Not sure what to write? Plan a story on a
[beat board](#beat-board) of index cards.

![A script note in the editor next to its exported PDF](https://raw.githubusercontent.com/michaelLobman/fountain-nib/main/docs/screenshot.png)

<sub>Shown in dark mode.</sub>

## Why Fountain Nib

I love writing. And discovering Fountain syntax reminded me of why -- a script that still looks like a script as plain text.

Simple and brilliant.

But... Capitalizing everything slows you down, plain text is harder to read, and no one wants to upload their script somewhere just to format it. I looked for software that had everything I wanted but couldn't find it. So I built it.

What was I looking for?

**Colors.** I always use dark mode, so I put great care into the theme. It's called Sky, and it's built on best practice and the strictest accessibility standards: a dark grey page, off-white text, sky blue headings. I tried every shade of every color and kept coming back to sky. But to each their own -- the plugin follows your light or dark setting, every color can be overridden, and Monochrome is there too, tested just as rigorously.

**Font.** Final scripts will always be in Courier. I wanted something more legible, modern, and pleasant to look at while writing. But what a script looks like on the final page matters while you're writing it. A line that wraps the wrong word at the wrong time kills the moment. I designed the editor and the export together, so every line breaks at the same word in both, even with their different fonts.

**Formatting.** When it's clear what you're typing, the formatting is there. Type a character's name in capitals once (or force it with `@`), and from then on `mike` plus Enter is enough. Scene headings show in capitals as soon as you type `int.` or `ext.`, the text is capitalized when you press Enter, and you get the blank line after it for free. Popular transitions are likewise capitalized, bolded, and colored when recognized.

**Beat board.** I needed to plan a new script but didn't want to find or waste index cards. So I built a grid of cards: a title on the front, a description on the back, five colors. Underneath, it's still a plain note.

**Mobile.** I am always writing, so the experience on the phone matters too. Obsidian handles the hard part, syncing between computer and phone. I just had to make a script readable and writable on a small screen. It took a lot of writing and trial and error, but it's the best I've found.

**Easy export.** When it's done, it's done. Right-click and save it. Then you're going to change it, so re-exporting should be just as easy. It is.

**Obsidian.** I like writing in it, so it had to work there.

And that's about it.

No features for the studio execs who don't read our scripts anyway.

No dual dialogue, because no one really needs it.

No "production" features, because if it gets to that point, it's someone else's job.

No `.fdx` export, because that's not really the point.

## Getting started

### Install

Open **Settings → Community plugins → Browse**, search for **Fountain Nib**,
then install and enable it.

To install by hand instead, download `main.js`, `manifest.json`, and
`styles.css` from the
[latest release](https://github.com/michaelLobman/fountain-nib/releases/latest)
into your vault's `.obsidian/plugins/fountain-nib/` folder. Open
**Settings → Community plugins**, reload the list, and turn on
**Fountain Nib**.

### Make a note a script

Run **Make this note a script** from the command palette, or add
`fountain: true` to a note's properties. The note can be in any folder. Only
notes with this property get script styling and **Export to PDF**. To skip
even that step, keep the property in a template (the core **Templates**
plugin) and start each new script from it.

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

### Bring in a script

Paste a Fountain script from another app into a script note, then run
**Capitalize scene headings, transitions, and character names** to clean up
its capitals.

## Writing

### Capitals

Scene headings, transitions, and character names are capitalized when you
press Enter at the end of the line: `int. office - night` becomes
`INT. OFFICE - NIGHT`. While you type, the line already shows in capitals.
After a scene heading or transition (`FADE IN` too), Enter also leaves a blank
line.

- **Characters:** write a name in capitals once, or start the line with `@`.
  After that, the name in any case on its own line is a character cue.
- **Transitions:** `FADE OUT.`, `FADE TO BLACK.`, `CUT TO BLACK.`, and
  `THE END` are recognized in any case, with or without the period, and
  without a leading `>`.
- **Keep it lowercase:** undo once. Start a line with `!` to keep it as
  action.

Lines changed without pressing Enter (edited in the middle, pasted, or
written before this feature) can stay lowercase. **Capitalize scene headings,
transitions, and character names** fixes the whole script at once; one undo
reverts it. The note stays plain Fountain, so it reads correctly in other
Fountain apps.

### Notes to yourself

Fountain's `[[notes]]`, boneyard (`/* … */`), and synopses (`= …`), and
Obsidian's `%% comments %%`, show faint in the editor and never print, as in
other Fountain apps. A `[[link]]` still opens its note in Obsidian, but its
text is left out of the PDF. Embeds (`![[…]]`) are dropped.

### Title page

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

Or set the same fields as properties:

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

Title, credit, author, and source are centered, the title in bold capitals.
Notes, copyright, and contact go bottom left; revision and draft date (or
`Date`) bottom right. Fields you leave out are left off the page, and the
note's name stands in for a missing title. Properties with these names print
even if they're there for something else, such as a `date` or `source` added
by a template or the Web Clipper; rename or remove those in script notes.

### Editor

- **Font:** Atkinson Hyperlegible Mono, designed by the Braille Institute for
  legibility.
- **Line breaks match the PDF:** the column is exactly 60 characters wide, the
  width of a printed page's text, and breaks lines where the PDF does: at
  spaces, and after hyphens and dashes. In a pane at least a page wide, every
  line ends at the same word in the editor and the PDF, at any font size.
  Formatting marks the PDF doesn't print, like `*` or a leading `@`, take room
  on the line while they show.
- **Cursor:** orange for contrast, and it doesn't blink.

## Beat board

Plan a story on index cards before the script exists. Run **Make this note a
beat board**, or add `beats: true` to a note's properties, and the note opens
as a board.

![A beat board of index cards in five colors, in columns](https://raw.githubusercontent.com/michaelLobman/fountain-nib/main/docs/beat-board.png)

The board is a grid you build as you go. It starts at four columns of four and
grows as you use the last row or column: three columns of ten cards, five of
five, whatever suits the story and your screen. The story runs down one column,
then on from the top of the next.

Cards have a title on the front, a
description on the back, and one of five colors, handy for marking acts or
following a character, subplot, or theme.

- **Add** a card by clicking an empty spot, or with **+**.
- **Select** a card to see its buttons. Double-click to type.
- **Move** a card by dragging it (on a phone, hold first).
- **Leave room** for a scene you haven't worked out by placing a card lower
  down. Otherwise the cards below move up when one leaves.
- **Columns stay put**, even empty. To close an empty one, point at any of its
  spots and click the left arrow.
- **On a phone**, the cards run in one list. The header's columns icon shows
  the grid.

| Key                     | Does                                  |
| ----------------------- | ------------------------------------- |
| `N`                     | New card below the selected one       |
| `Shift+N`               | New card in a new column after it     |
| `Enter`                 | Type in the selected card             |
| `F` / `Shift+F`         | Flip the card / flip them all         |
| `1` to `5`              | Color the card                        |
| `G`                     | Leave an empty spot below the card    |
| `Delete`                | Delete a card, or close an empty spot |
| Arrows / `Alt` + arrows | Select / move                         |
| `-` / `=`               | Smaller / larger cards                |
| `Cmd/Ctrl+Z`            | Undo (`Cmd/Ctrl+Shift+Z` redoes)      |

The board is still a plain note: each card is a `##` heading with its
description under it, and a `#` line starts each new column. A color is a
comment at the end of the heading (`## The deadline %%orange%%`), and an empty
spot above a card is `## %%gap%%`. **Show as text** in the board's header shows
the note's text.

Making an outline you already have a board changes none of its text, but the
board shows only cards. Text above the first heading, the words on a `#` line,
and text right under one stay in the note without showing. **Show as text**
brings them back into view.

## Export

Run **Export to PDF** from the command palette or the note's right-click or
**…** menu. The PDF is saved next to the note as `<title> <date>.pdf` and
opens right away. Exporting again the same day adds ` (2)`, ` (3)`, so nothing
is overwritten.

- **Font:** Courier Prime, the standard screenplay face. It covers Latin
  scripts only; other characters (Greek, Cyrillic, CJK, arrows, emoji) print
  as empty boxes, and the export names any it finds.
- **Paper:** US Letter by default, or A4 under **Settings → Fountain Nib →
  Paper size**. An A4 page holds 58 lines of script instead of 54. Lines break
  at the same words on both.
- **Private:** the plugin makes no network requests. Your script never leaves
  your device. Works on desktop and mobile.

## Colors

Sky's colors are tones from Google's Material 3 color system: a dark gray page
rather than black, and off-white text rather than white, so text doesn't glow
and smear. Every color meets WCAG AA contrast against the page, and body text
meets AAA. Scene headings are blue because blue stays distinct with red-green
color blindness. The plugin follows Obsidian's light or dark setting.

For a plainer page, **Settings → Fountain Nib → Script colors → Monochrome**
keeps scene headings and transitions in the text color, marked by bold and
capitals alone. The cursor and selection stay orange in both.

To change any color, add a [CSS snippet](https://help.obsidian.md/snippets):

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
`--fn-unprinted-color` (notes and boneyard), `--fn-caret-color`, and
`--fn-selection-color`.

## Not supported

Dual dialogue (`^`), lyrics (`~`), and `.fdx` export. Sections (`#`) stay
Markdown headings and are left out of the PDF. The full list of supported
elements is in
[docs/DESIGN.md](https://github.com/michaelLobman/fountain-nib/blob/main/docs/DESIGN.md#fountain-support),
along with every decision and the reasons behind it.

## Feedback

Ideas that help you write, and bugs, are welcome in
[issues](https://github.com/michaelLobman/fountain-nib/issues).

## License

[MIT](https://github.com/michaelLobman/fountain-nib/blob/main/LICENSE). The
bundled Courier Prime and Atkinson Hyperlegible Mono fonts are under the SIL
Open Font License
([assets/fonts/OFL.txt](https://github.com/michaelLobman/fountain-nib/blob/main/assets/fonts/OFL.txt),
[assets/fonts/OFL-AtkinsonHyperlegibleMono.txt](https://github.com/michaelLobman/fountain-nib/blob/main/assets/fonts/OFL-AtkinsonHyperlegibleMono.txt)).
