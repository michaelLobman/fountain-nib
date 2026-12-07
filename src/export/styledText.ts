import type { TextRange } from "../fountain/emphasis";

export interface TextStyle {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
}

export interface StyledRun {
  readonly text: string;
  readonly style: TextStyle;
}

export const PLAIN: TextStyle = {
  bold: false,
  italic: false,
  underline: false,
};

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

export function wrapRuns(
  runs: readonly StyledRun[],
  width: number,
): StyledRun[][] {
  return wrapRanges(plainText(runs), width).map((range) =>
    sliceRuns(runs, range),
  );
}

export function wrapRanges(text: string, width: number): TextRange[] {
  const ranges: TextRange[] = [];
  let start = skipSpaces(text, 0);
  while (start < text.length) {
    const fitsOnLine = text.length - start <= width;
    const breakAt = fitsOnLine ? text.length : findBreak(text, start, width);
    ranges.push({ from: start, to: trimSpacesBefore(text, start, breakAt) });
    start = skipSpaces(text, breakAt);
  }
  return ranges;
}

function findBreak(text: string, start: number, width: number): number {
  const limit = start + width;
  const lastSpace = text.lastIndexOf(" ", limit);
  return lastSpace > start ? lastSpace : limit;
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
