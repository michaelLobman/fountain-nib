/**
 * Seeded random edits for checking that incremental restyling always matches
 * restyling from scratch. Seeded so that a failure can be replayed.
 */

export interface TextEdit {
  readonly from: number;
  readonly to: number;
  readonly insert: string;
}

/** A script that exercises everything that spans lines or looks around. */
export const EDIT_FIXTURE = `---
fountain: true
title: Fixture
---
Title: The Drawer
Author: Mike

FADE IN:

INT. KITCHEN - NIGHT

Mara slams the drawer. She looks at the _empty_ space.

MARA
(quietly)
Where is it? %% does she know? %%

/* A cut scene that spans

blank lines. */

JONAH (O.S.)
Looking for something?

\`\`\`
CODE BLOCK
\`\`\`

Setext heading
==============

%% a comment
over

several lines %%

EXT. HOUSE - DAY

= Mara decides.

> THE END <

CUT TO:

===

.FORCED HEADING

!FORCED ACTION

@mcCLANE
Yippee.
`;

const SNIPPETS = [
  "x",
  " ",
  "\n",
  "\n\n",
  "%%",
  "/*",
  "*/",
  "```",
  "~~~",
  "MARA",
  "(beat)",
  "(",
  ")",
  "INT. ",
  "EXT. HOUSE - DAY",
  "CUT TO:",
  ">",
  "<",
  "===",
  "---",
  "_",
  "Title: X",
  "# ",
  "= ",
  "!",
  "@",
  ".",
  "FADE IN:",
  "    ",
];

/** mulberry32: a small, fast, seedable generator. */
export function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomEdit(text: string, random: () => number): TextEdit {
  const pick = (n: number): number => Math.floor(random() * n);
  const from = pick(text.length + 1);
  const kind = random();
  const to =
    kind < 0.5
      ? from
      : Math.min(text.length, from + 1 + pick(kind < 0.9 ? 8 : 60));
  const insert =
    kind >= 0.5 && kind < 0.75 ? "" : (SNIPPETS[pick(SNIPPETS.length)] ?? "");
  return { from, to, insert };
}

export function applyEdit(text: string, edit: TextEdit): string {
  return text.slice(0, edit.from) + edit.insert + text.slice(edit.to);
}
