import type { TextRange } from "../fountain/emphasis";
import { PLAIN } from "../fountain/inlineText";
import type { StyledRun } from "../fountain/inlineText";
import { canBreakBefore } from "./lineBreaks";

const LOW_SURROGATE_FIRST = 0xdc00;
const LOW_SURROGATE_LAST = 0xdfff;

export function plainRun(text: string): StyledRun {
  return { text, style: PLAIN };
}

export function plainText(runs: readonly StyledRun[]): string {
  return runs.map((run) => run.text).join("");
}

export function boldRuns(runs: readonly StyledRun[]): StyledRun[] {
  return runs.map((run) => ({ ...run, style: { ...run.style, bold: true } }));
}

export function uppercaseRuns(runs: readonly StyledRun[]): StyledRun[] {
  return runs.map((run) => ({ ...run, text: run.text.toUpperCase() }));
}

export interface WrappedRange extends TextRange {
  readonly endsMidWord: boolean;
}

export interface WrappedLine {
  readonly runs: StyledRun[];
  readonly endsMidWord: boolean;
}

export function wrapRuns(
  runs: readonly StyledRun[],
  width: number,
): WrappedLine[] {
  return wrapRanges(plainText(runs), width).map((range) => ({
    runs: sliceRuns(runs, range),
    endsMidWord: range.endsMidWord,
  }));
}

export function wrapRanges(text: string, width: number): WrappedRange[] {
  const ranges: WrappedRange[] = [];
  let start = skipSpaces(text, 0);
  while (start < text.length) {
    const fitsOnLine = text.length - start <= width;
    const breakAt = fitsOnLine ? text.length : findBreak(text, start, width);
    ranges.push({
      from: start,
      to: trimSpacesBefore(text, start, breakAt),
      endsMidWord: !fitsOnLine && text[breakAt] !== " ",
    });
    start = skipSpaces(text, breakAt);
  }
  return ranges;
}

function findBreak(text: string, start: number, width: number): number {
  const limit = start + width;
  for (let index = limit; index > start; index--) {
    if (text[index] === " " || canBreakBefore(text, index)) return index;
  }
  return splitsCharacter(text, limit) && limit - 1 > start ? limit - 1 : limit;
}

function splitsCharacter(text: string, index: number): boolean {
  const code = text.charCodeAt(index);
  return code >= LOW_SURROGATE_FIRST && code <= LOW_SURROGATE_LAST;
}

function skipSpaces(text: string, position: number): number {
  let index = position;
  while (text[index] === " ") index++;
  return index;
}

function trimSpacesBefore(text: string, start: number, end: number): number {
  let index = end;
  while (index > start && text[index - 1] === " ") index--;
  return index;
}

export function sliceRuns(
  runs: readonly StyledRun[],
  { from, to }: TextRange,
): StyledRun[] {
  const sliced: StyledRun[] = [];
  let offset = 0;
  for (const run of runs) {
    const runEnd = offset + run.text.length;
    const text = run.text.slice(
      Math.max(0, from - offset),
      Math.max(0, to - offset),
    );
    if (text) sliced.push({ text, style: run.style });
    offset = runEnd;
  }
  return sliced;
}
