import { classifyPassage, classifyScript } from "./classify";
import type { ClassifiedPassage, ClassifiedScript } from "./classify";
import { INITIAL_SCAN_STATE, sameScanState } from "./markdownRegions";

export interface LineSource {
  readonly lineCount: number;
  line(index: number): string;
}

export interface LineChange {
  readonly from: number;
  readonly newTo: number;
}

export interface Reclassified {
  readonly script: ClassifiedScript;
  readonly from: number;
  readonly to: number;
}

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
