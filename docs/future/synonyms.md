# Future: Show synonyms

**Status: removed on 2026-12-08 to keep the plugin lean.** This file keeps
the decisions in case the feature comes back. The last working
implementation is in commit `2730524` (`src/synonyms/`,
`src/obsidian/synonyms.ts`, `tests/synonyms/`); restore it from there
rather than starting over.

## What it was

- **Command:** **Show synonyms**, bound to a hotkey, in script notes only.
  It looked up the word at or just before the cursor (`waits.|` looked up
  "waits"), or a selection of up to four words as a phrase (`look at` →
  `examine`). A longer selection got a notice.
- **Popup:** Obsidian's own `Menu`, opened just below the word in whichever
  window held the note, with a labelled section per part of speech
  (**Verbs**, **Nouns**, **Adjectives**, **Adverbs**), up to 20 words each.
  A section of one word was left out as noise. Choosing a word was one
  undoable edit and kept the original's capitalization (`WALKED` →
  `STROLLED`). If the word changed during the lookup, nothing was replaced
  and a notice asked to run the command again.
- **Data:** the free [Datamuse API](https://www.datamuse.com/api/)
  (`/words?ml=<word>&md=p&max=100`, no key), through Obsidian's
  `requestUrl` with a 5-second timeout and an in-memory session cache. Each
  result went into the section of its first part-of-speech tag, in
  Datamuse's order. Results with no part of speech, and forms of the
  looked-up word (`looke`, `looking at` for "look"), were dropped.
- **Third-person verbs:** Datamuse reads "looks" or "peers" as a plural
  noun. A word ending in -s was also looked up as its base ("look") and as a
  verb ("to look"); those verbs opened the menu with -s added back
  (`stares`, `gazes`).
- **Network disclosure:** the README stated that each lookup sends only the
  word or phrase, and only when the command runs.
- **Menu placement:** Obsidian's `Editor` has no public way to get the
  cursor's screen position, so the plugin tracked CodeMirror views and used
  `coordsAtPos`, matching views to editors through `editorInfoField`.

## Why Datamuse

Compared on the word "look" against 23 words a screenwriter would want
(stare, glance, peer, gaze…): Open English WordNet lists no synonyms for the
main sense; Moby Thesaurus has all 23 but as 298 unordered entries and adds
6–9 MB to `main.js`; Datamuse offers 17 of 23, ranked, with nothing to
bundle. The cost is network use and part-of-speech sections instead of
meaning groups.

## Known problems to fix before bringing it back

Found in the 2026-12-08 review:

- **Inflected verbs were dropped on every lookup**, not just third-person
  ones, so "walked" returned no synonyms at all. Only filter when the word
  was looked up as a third-person verb.
- **The irregular-past list held base verbs** (`beat`, `found`, `saw`,
  `hid`), and the `-ed` rule caught `embed`, so good synonyms were dropped.
- **Every failure said "Check your connection"**, even for timeouts, HTTP
  429/500, or a malformed response. Give server errors their own message.
- **Menu keyboard handling was never checked in the app** (whether arrow
  keys skip the section labels).
- **Long menus:** up to 80 items is a lot, especially on a phone. A
  layout with columns per section, or a searchable list, would read better.
- **Offline:** an offline source (e.g. Moby ranked by word frequency) could
  be a fallback when Datamuse can't be reached.
