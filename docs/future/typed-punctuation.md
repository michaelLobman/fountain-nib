# Future: Typed punctuation

**Status: removed on 2026-12-08.** Smart punctuation is a keyboard setting
(on iOS, **Settings → General → Keyboard → Smart Punctuation**); turning it
off there does the job without the plugin changing what the writer types.
The last working implementation is in commit `9a3ea34`
(`src/editor/typedPunctuation.ts`, `tests/editor/typedPunctuation.test.ts`);
restore it from there rather than starting over.

## What it was

- A CodeMirror transaction filter, in script notes only, that undid smart
  punctuation as the writer typed: an ellipsis character (`…`) went back to
  three periods and an em dash (`—`) back to two hyphens, the typewriter
  punctuation screenplays use.
- Only typed input counted (`input` user events); pasted and dropped text
  was kept as is. The replacement joined the typing transaction, so one undo
  removed both.
- A version that turned two typed hyphens into an em dash (commit
  `f01633d`) was tried and reversed the same day: screenplays keep `--`.

## Why it was removed

- It changed text the writer meant to type. The plugin rewrites text only
  where Fountain needs it: capitals on Enter (see Capitals in
  [DESIGN.md](../DESIGN.md#editor-styling)).
- It ran on desktop too, so a deliberately typed em dash
  (Option-Shift-hyphen on a Mac) could not be kept.
- Courier Prime has both characters, so the PDF prints them correctly
  either way.
