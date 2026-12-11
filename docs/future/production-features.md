# Future: Production features

**Status: left out on purpose.** Weighed on 2026-12-11 during a review of
what screenwriting apps usually offer. Fountain Nib is for writing a script,
and these features serve production (or are rare while writing), so they
aren't built.

## Scene numbers

Fountain's `#1A#` at the end of a scene heading. Numbers are added when a
script is locked for production, by the production office, not by the writer
while drafting. Today `#1A#` prints as typed.

If built: strip `#…#` from the heading and print the number in both margins
(columns left of 0 and right of 59 already work in `export/pdf.ts`).

## Revision marks

Asterisks in the right margin beside changed lines, and colored revision
pages (blue, pink, yellow…). They follow a locked script through production
and need a notion of drafts or diffs the plugin doesn't have: each export
would have to compare against the last locked version.

## Dual dialogue

Fountain's `^` after the second character name prints two speeches side by
side. It's rare outside comedy and overlapping arguments, and the costliest of
the three: two narrow columns on the page, pagination that keeps both
speeches together, and an editor layout to match. Today the `^` prints and
the speeches are stacked.
