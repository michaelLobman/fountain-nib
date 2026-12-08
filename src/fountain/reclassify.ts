import { classifyPassage, classifyScript } from "./classify";
import type { ClassifiedPassage, ClassifiedScript } from "./classify";
import { INITIAL_SCAN_STATE, sameScanState } from "./markdownRegions";

/** Read access to a document's lines, so callers need not copy them all. */
export interface LineSource {
  readonly lineCount: number;
  line(index: number): string;
}

/**
 * The lines an edit touched, as 0-based indexes: the new document's lines
 * `from`..`newTo`. Lines before them are unchanged, and so are lines after
 * them, which have only moved.
 */
export interface LineChange {
  readonly from: number;
  readonly newTo: number;
}

export interface Reclassified {
  readonly script: ClassifiedScript;
  /** The new lines that were classified again, `from`..`to` inclusive. */
  readonly from: number;
  readonly to: number;
}

/**
 * Updates a classified script after an edit, classifying again only the
 * passage around the edit. A line's kind depends on its neighbours and on
 * whether a comment or code block is open; neighbours stop mattering at a
 * blank line. So the passage runs from the blank line before the edit to the
 * first blank line after it where the open comment or code block is the same
 * as before the edit. Everything past that point is unchanged.
 */
export function reclassify(
  previous: ClassifiedScript,
  doc: LineSource,
  change: LineChange,
): Reclassified {
  const start = findBlankLine(doc, change.from - 1, -1);
  if (change.from <= previous.headEnd || start < previous.headEnd) {
    return {
      script: classifyScript(linesOf(doc, 0, doc.lineCount - 1)),
      from: 0,
      to: doc.lineCount - 1,
    };
  }

  const startState = previous.states[start - 1] ?? INITIAL_SCAN_STATE;
  const shift = doc.lineCount - previous.lines.length;
  const end = findBlankLine(doc, change.newTo + 1, 1);
  if (end !== -1) {
    const passage = classifyPassage(linesOf(doc, start, end), startState);
    const before = previous.states[end - shift];
    const after = passage.states.at(-1);
    if (before && after && sameScanState(before, after)) {
      return splice(previous, passage, start, end, shift);
    }
  }

  const last = doc.lineCount - 1;
  const passage = classifyPassage(linesOf(doc, start, last), startState);
  return splice(previous, passage, start, last, shift);
}

/** The nearest blank line from `index` in `step` direction, or -1. */
function findBlankLine(doc: LineSource, index: number, step: 1 | -1): number {
  for (let i = index; i >= 0 && i < doc.lineCount; i += step) {
    if (doc.line(i).trim() === "") return i;
  }
  return -1;
}

function linesOf(doc: LineSource, from: number, to: number): string[] {
  const lines: string[] = [];
  for (let i = from; i <= to; i++) lines.push(doc.line(i));
  return lines;
}

function splice(
  previous: ClassifiedScript,
  passage: ClassifiedPassage,
  from: number,
  to: number,
  shift: number,
): Reclassified {
  const keepFrom = to - shift + 1;
  return {
    script: {
      lines: [
        ...previous.lines.slice(0, from),
        ...passage.lines,
        ...previous.lines.slice(keepFrom),
      ],
      states: [
        ...previous.states.slice(0, from),
        ...passage.states,
        ...previous.states.slice(keepFrom),
      ],
      headEnd: previous.headEnd,
    },
    from,
    to,
  };
}
