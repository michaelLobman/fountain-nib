# Future: Character name suggestions

**Status: not built.** Considered on 2026-12-09 alongside
[known character names](../DESIGN.md#character-names) and left out to keep
the plugin lean: learned names in any case, plus a name that waits for its
dialogue as the cursor moves under it, cover typing names on a phone.

## The idea

- While typing on a line where a character can start (blank line above),
  offer the note's known names: `Ma` suggests `MATT`.
- On a phone, tap a suggestion; on desktop, Tab or Enter accepts it.
- The names would come from the classifier's learned names
  (`ClassifiedScript.characterNames`), so no list to maintain.

## Open questions

- Obsidian's `EditorSuggest` would insert the name into the note. It should
  insert `MATT`, matching the capitals written on Enter (see Capitals in
  [DESIGN.md](../DESIGN.md#editor-styling)).
- Tab alone (desktop) was also raised, but it does nothing for the phone,
  where typing names is hardest.
