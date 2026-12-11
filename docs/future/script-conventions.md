# Future: Script conventions as options

**Status: pinned, not built.** Found on 2026-12-11 while measuring
professionally produced screenplay PDFs against the export (see
[Element positions](../DESIGN.md#element-positions)). The current
behavior is preferred; these are kept in case writers ask for them,
most likely as settings.

## (CONT'D) within a scene

Professional scripts mark a character who speaks again after an action
line with `(CONT'D)`, dozens of times per script (53 in one, 74 in
another), far more than page breaks alone would produce. The export adds
`(CONT'D)` only when dialogue continues across a page break.

If built: in the PDF only, never in the note, so the text stays what the
writer typed. Decide what resets it (a scene heading, another character
speaking) and whether a parenthetical or transition in between counts.

## Plain scene headings and transitions

The export prints scene headings and transitions in bold. Two of the
measured scripts embed no bold font at all, so their headings are plain;
plain headings are common and may be the more usual default.

If built: a setting for plain headings and transitions in the PDF. The
editor could stay bold, since it marks headings for the writer, not the
reader.
