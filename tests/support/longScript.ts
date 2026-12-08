import { layoutScript } from "../../src/export/layout";

const FRONTMATTER = "---\nfountain: true\ntitle: Long Script\n---";

function scene(index: number): string {
  return `INT. KITCHEN ${String(index)} - NIGHT

Mara slams the drawer. She looks at the _empty_ space where the key should
be, then at the door, then back at the drawer as if it might change its mind.

MARA
(quietly)
Where is it? I put it right here. I know I did. %% does she already know? %%

JONAH (O.S.)
Looking for something?

She turns. Jonah leans in the doorway, the key dangling from one finger.

/* Cut: Mara reaches for the knife block. */

MARA
Give it to me, Jonah. I'm not asking twice, and I'm *not* in the mood.

JONAH
(grinning)
Say please.

= Mara decides whether to trust him.

CUT TO:`;
}

function scriptWithScenes(sceneCount: number): string {
  const scenes = Array.from({ length: sceneCount }, (_, i) => scene(i + 1));
  return [FRONTMATTER, ...scenes].join("\n\n") + "\n";
}

export function scriptPageCount(text: string): number {
  return layoutScript(text.split("\n")).length;
}

/**
 * A script note whose exported script runs to at least `pages` pages
 * (not counting the title page).
 */
export function longScript(pages: number): string {
  const sample = 20;
  const pagesPerScene = scriptPageCount(scriptWithScenes(sample)) / sample;
  let sceneCount = Math.ceil(pages / pagesPerScene);
  while (scriptPageCount(scriptWithScenes(sceneCount)) < pages) sceneCount++;
  while (
    sceneCount > 1 &&
    scriptPageCount(scriptWithScenes(sceneCount - 1)) >= pages
  ) {
    sceneCount--;
  }
  return scriptWithScenes(sceneCount);
}
