import type { StyledRun } from "../fountain/inlineText";
import { plainText, wrapRuns } from "./styledText";

export const LINES_PER_PAGE = 55;
export const COLUMNS_PER_LINE = 60;

export interface PlacedText {
  readonly column: number;
  readonly runs: readonly StyledRun[];
}

export interface PageLine extends PlacedText {
  readonly row: number;
}

export interface Page {
  readonly numberLabel: string | null;
  readonly lines: readonly PageLine[];
}

export interface FittedText extends PlacedText {
  readonly endsMidWord: boolean;
}

export interface TextBox {
  readonly column: number;
  readonly width: number;
  readonly align: "left" | "center" | "right";
}

export function fitToBox(
  runs: readonly StyledRun[],
  box: TextBox,
): FittedText[] {
  return wrapRuns(runs, box.width).map(({ runs: line, endsMidWord }) => ({
    column: columnInBox(box, plainText(line).length),
    runs: line,
    endsMidWord,
  }));
}

function columnInBox(box: TextBox, length: number): number {
  const slack = Math.max(0, box.width - length);
  switch (box.align) {
    case "left":
      return box.column;
    case "center":
      return box.column + Math.floor(slack / 2);
    case "right":
      return box.column + slack;
  }
}
