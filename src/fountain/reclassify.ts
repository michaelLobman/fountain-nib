import {
  classifyPassage,
  classifyScript,
  countCharacterNames,
} from "./classify";
import type {
  CharacterNames,
  ClassifiedPassage,
  ClassifiedScript,
} from "./classify";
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
    return classifyWhole(doc);
  }

  const startState = previous.states[start - 1] ?? INITIAL_SCAN_STATE;
  const shift = doc.lineCount - previous.lines.length;
  const end = findBlankLine(doc, change.newTo + 1, 1);
  if (end !== -1) {
    const passage = classifyPassage(
      linesOf(doc, start, end),
      startState,
      previous.characterNames,
    );
    const before = previous.states[end - shift];
    const after = passage.states.at(-1);
    if (before && after && sameScanState(before, after)) {
      return spliceOrRestart(previous, passage, doc, start, end, shift);
    }
  }

  const last = doc.lineCount - 1;
  const passage = classifyPassage(
    linesOf(doc, start, last),
    startState,
    previous.characterNames,
  );
  return spliceOrRestart(previous, passage, doc, start, last, shift);
}

function classifyWhole(doc: LineSource): Reclassified {
  return {
    script: classifyScript(linesOf(doc, 0, doc.lineCount - 1)),
    from: 0,
    to: doc.lineCount - 1,
  };
}

function spliceOrRestart(
  previous: ClassifiedScript,
  passage: ClassifiedPassage,
  doc: LineSource,
  from: number,
  to: number,
  shift: number,
): Reclassified {
  const replaced = previous.lines.slice(from, to - shift + 1);
  const characterNames = updatedNames(
    previous.characterNames,
    countCharacterNames(replaced),
    countCharacterNames(passage.lines),
  );
  if (!sameNames(previous.characterNames, characterNames)) {
    return classifyWhole(doc);
  }
  return splice(previous, passage, characterNames, from, to, shift);
}

function updatedNames(
  names: CharacterNames,
  removed: CharacterNames,
  added: CharacterNames,
): Map<string, number> {
  const updated = new Map(names);
  for (const [name, count] of removed) {
    const remaining = (updated.get(name) ?? 0) - count;
    if (remaining > 0) updated.set(name, remaining);
    else updated.delete(name);
  }
  for (const [name, count] of added) {
    updated.set(name, (updated.get(name) ?? 0) + count);
  }
  return updated;
}

function sameNames(a: CharacterNames, b: CharacterNames): boolean {
  if (a.size !== b.size) return false;
  for (const name of a.keys()) if (!b.has(name)) return false;
  return true;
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
  characterNames: CharacterNames,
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
      characterNames,
    },
    from,
    to,
  };
}
