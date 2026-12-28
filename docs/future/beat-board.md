# Future: Beat board

**Status: planned, not built.** Scoped on 2026-12-28 with a clickable
prototype, then reviewed the same day. Every decision below is settled. Check
the points marked **Verify** while building. Don't start building until the
author says so.

## Goal

Plan a story as index cards before the script exists. A note with
`beats: true` opens as a board of cards, each with a title and an optional
description. Drag them around, and the others shift to make room.

_Why build it:_ Obsidian's Canvas has the right feel but too much around it,
and its new cards aren't index-card sized. The core Outline panel reorders
headings by dragging but shows no cards. Bases needs a separate note for
every card.

## Prototype

<https://claude.ai/artifact/FToTF25sQaxCqwpUrU34M6> (private to the author).
It's one HTML page with no libraries, and its source is the reference for the
behavior below. It saves only in the browser and has no Obsidian code. It was
tested in a desktop browser and an emulated phone, not on a real phone.

## Settled: how the board behaves

**Layout**

- Cards sit in a grid that wraps to the width of the pane. Card order is
  story order. There are no free positions or gaps.
- A card is 300 × 180 (3x5). On a phone, it's one column of full-width cards,
  140 high, so more of them fit on screen.
- Colored titles with a line under them. Orange outline while typing, sky
  outline when only selected.
- Cards can be given one of five [colors](#settled-card-colors), to group them
  by storyline, act, or character. Sky is the default.
- Nothing else on the board: no arrows, resizing, zoom, or toolbar.

**New card**

- **+** or `N` adds a card after the one you're in, or at the end if you're
  not in one. `Cmd/Ctrl+Enter` does the same while typing.
- The new card is sky, whatever the color of the card before it. It's selected, **with no cursor in it**, so pressing **+** again
  lays out several.
- It fades in where it belongs (180 ms), or appears instantly when the device
  is set to reduce motion. It must not slide in from the corner.

**Editing**

- **One tap types**, in any card, new ones included. Needing a second tap was
  tried and rejected.
- Enter in the title moves to the description. Esc stops typing and leaves
  the card selected. Tapping empty board deselects.
- A red trash can icon sits in the top right corner of the card you're in.
  Not a text button. Undo restores the card.

**Moving**

- With a mouse, drag. On touch, hold for 220 ms and then drag, so a quick
  swipe still scrolls. The board scrolls when a card nears its edge.
- A dragged card ends up selected, with no cursor.
- With a card selected: arrows select another card, `Alt/Option` + arrows
  move it, Enter types, Delete deletes.

## Settled: a normal note, in this plugin

A board is a Markdown note with `beats: true`, shown in a board view. It's part
of Fountain Nib, in its own folder (`src/beats/`).

_Why in this plugin:_ it reverses DESIGN.md's non-goal of index cards, on
purpose. One install, and it shares the colors and how properties are read.

_Why a note:_ search, links, tags, properties, and templates work on it, it
syncs like a script, its text can be edited directly, and it's still readable
without the plugin. The cost is that the plugin has to switch the pane to the
board itself.

Weighed and not chosen:

- **A file type of its own (`.beats`).** It would open as a board every time,
  with no switching. But Obsidian doesn't index such a file, and can't open it
  without the plugin. It's the fallback if opening by property can't be made
  reliable, and could reuse the cards and the format.
- **A board block inside a note.** Cramped on a phone, and each edit redraws
  the block.
- **Cards drawn inside the editor.** Dragging would fight with text editing.
- **Building on Canvas.** It relies on undocumented internals.

## Settled: card colors

| Color  | Light     | Dark      | From                                           |
| ------ | --------- | --------- | ---------------------------------------------- |
| Sky    | `#00658d` | `#83cfff` | Scene headings                                 |
| Orange | `#a85300` | `#ff8e33` | The caret                                      |
| Green  | `#23695a` | `#90d4c1` | The names color tried and dropped in DESIGN.md |
| Yellow | `#534600` | `#f5d327` | New: hue 98, chroma 60, tones 30 and 85        |
| Purple | `#9f38cc` | `#d575ff` | New: hue 320, chroma 75, tones 45 and 65       |

- All five work the same way, sky included: a colored title and a 3px line
  under it, on the same plain card. A tinted band behind the titles of colored
  cards was tried and rejected, because sky cards had none.
- The title uses the shade for the mode. The line uses the dark-mode shade in
  both, matching the dot, because yellow dark enough to read on white looks
  brown.
- Titles meet WCAG AA on the card.
- Red is left out: it means delete. Sky and green are the closest pair,
  especially with blue-yellow color blindness, so each choice is also named.
- A dot beside the trash can opens the five choices, only on the card you're
  in. With a card selected, `1` to `5` do the same. Picking a color doesn't
  move or add the cursor, and is its own undo step.
- The outlines keep their colors whatever the card's color: orange means
  typing, sky means selected.
- The script colors setting (Monochrome) doesn't affect the board: all five
  colors stay, sky included.

## Settled: the file

The note stays plain Markdown. Each `##` heading is a card's title, and the
text under it is the description:

```markdown
---
beats: true
---

## Mike hates his software

He loses a page to autoformatting.

## He builds his own %%orange%%
```

- **A card owns everything up to the next `##`.** Its description is that
  text, raw, shown and edited as plain text on the card. That includes `#`
  and `###` lines, lists, and embeds. Moving a card moves all of it.
- No positions or IDs are written to the note.
- Nothing may be lost: frontmatter and anything above the first card are the
  only text the board doesn't show, and they're written back exactly as they
  were. Opening a board without changing it must not change the file.
- A heading inside a code block or comment isn't a card.
- **A typed `## ` line splits the card.** When a description gets a line that
  starts with `## `, the board turns it into a new card once typing stops, so
  the board always matches the file. No escaping.
- **A card with no title** is written as a bare `##`.
- **Color** is a marker at the end of the heading: `%%orange%%`, the color's
  name in lower case. Sky, the default, has no marker. It's the lightest
  choice. Obsidian hides it in reading view even without the plugin, and in
  other Markdown apps it shows as readable text. The plugin colors `##`
  headings in a board's text view to match. **Verify** how the marker shows
  in the Outline panel and in links to the heading. A wrapper
  (`<span style="color:…">`) was weighed and not chosen: it's noisy as text,
  and one fixed color can't suit both light and dark mode.
- A note with both `fountain: true` and `beats: true` is a script: the script
  wins, and the board stays off.
- Read the property as `fountain` is read: the name in any case, and only the
  checkbox `true` (`fountain/scriptNote.ts`).

## Settled: the Obsidian side

- **View:** a `TextFileView`, which loads and saves the note and reports
  changes made elsewhere (sync, another pane).
- **Saving:** every change calls `requestSave`, Obsidian's usual debounce,
  the same as the editor. That covers typing, moving, adding, deleting, and
  color.
- **Opening as a board, every time:** Obsidian picks a view by file
  extension, before it reads properties. Scripts don't need that (they're
  the normal Markdown view with decorations), but a board is a different
  view, so the plugin has to switch the pane to it when a `beats: true` note
  opens. Try the public `leaf.setViewState` first. **Verify** that it doesn't
  flash the text or break back and forward.
- **Back to the text:** an action in the pane's header, and one to return.
  Switching to text lasts only while the note stays open in that pane.
  The next time the note opens, it's a board again. Nothing is remembered.
- **Command:** **Make this note a beat board**, beside **Make this note a
  script** (`obsidian/makeScriptCommand.ts`). It only adds `beats: true`.
  Text already in a note with no `##` headings stays as it is, above the
  first card, so the board starts empty.
- **Undo:** whole-board snapshots. Each step saves the list of cards, undo
  puts the previous one back, and any change to the file from elsewhere
  clears the history, so undo can never overwrite it. Route `Cmd/Ctrl+Z`
  through the view's own keyboard scope. **Verify** that it reaches the
  board. If it can't be made reliable, ship without undo instead: deleting a
  card then asks first, and undo waits for a later version.
- **Dragging:** reuse the prototype's pointer code. No library is needed.
- **Phone:** **Verify** on a real one that holding to drag doesn't open a
  sidebar or start text selection, and that the keyboard doesn't cover the
  card being typed in.

## Build order

1. Parse and write the cards in `src/beats/`, with no Obsidian imports, and
   test that notes survive the round trip, including bare `##` titles, color
   markers, a typed `## ` line splitting a card, and headings inside code
   blocks and comments.
2. The view: show, edit, add, delete, and undo.
3. Dragging, with mouse and touch.
4. Opening with a command and the header action, so there's a board to use.
   Then opening automatically by property. If that isn't reliable, the board
   still works without it.
5. Try it in a real vault, on a computer and a phone.
6. In the same commits as the code, update [DESIGN.md](../DESIGN.md): take
   index cards off its non-goals, and change "the plugin adds no UI beyond
   commands, one menu item, and two settings" to include the board. Then the
   README.

Run `npm run check` before every commit.

## Not in this version

Act headings of any kind (a `#` line is just description text), reordering a script's scenes from cards, free placement, links between cards,
and turning beats into scenes.
