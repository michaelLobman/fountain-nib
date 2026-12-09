import { isAwaitingDialogue } from "./classify";
import type { ClassifiedLine, ClassifiedScript, LineKind } from "./classify";
import { INLINE_CODE } from "./emphasis";
import type { TextRange } from "./emphasis";

const CAPITALIZED_KINDS: ReadonlySet<LineKind> = new Set([
  "sceneHeading",
  "transition",
  "fadeIn",
  "character",
]);

const KEPT_AS_TYPED = [/\[\[[^\]]*\]\]/g, /\]\([^)]*\)/g, INLINE_CODE];

export function capitalizedLine(
  script: ClassifiedScript,
  index: number,
  written: string,
): string | null {
  const line = script.lines[index];
  if (!line || !isWrittenInCapitals(script, index)) return null;
  const capitalized = capitalize(written, line);
  return capitalized === written ? null : capitalized;
}

function isWrittenInCapitals(script: ClassifiedScript, index: number): boolean {
  const line = script.lines[index];
  if (!line || line.text.trim().startsWith("@")) return false;
  return (
    CAPITALIZED_KINDS.has(line.kind) || isAwaitingDialogue(script, index + 1)
  );
}

function capitalize(written: string, line: ClassifiedLine): string {
  const kept = keptAsTyped(written, line);
  let result = "";
  let runStart = 0;
  for (let i = 1; i <= written.length; i++) {
    if (i < written.length && kept[i] === kept[runStart]) continue;
    const run = written.slice(runStart, i);
    result += kept[runStart] ? run : run.toUpperCase();
    runStart = i;
  }
  return result;
}

function keptAsTyped(
  written: string,
  { text, boneyard }: ClassifiedLine,
): boolean[] {
  const kept = Array.from(
    { length: written.length },
    (_, i) => text[i] !== written[i],
  );
  const ranges = [
    ...boneyard,
    ...KEPT_AS_TYPED.flatMap((pattern) => rangesOf(written, pattern)),
  ];
  for (const { from, to } of ranges) kept.fill(true, from, to);
  return kept;
}

function rangesOf(text: string, pattern: RegExp): TextRange[] {
  return [...text.matchAll(pattern)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}
