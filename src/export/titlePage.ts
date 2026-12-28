import { toStyledRuns } from "../fountain/inlineText";
import type { StyledRun } from "../fountain/inlineText";
import type { Frontmatter } from "../fountain/noteProperties";
import { COLUMNS_PER_LINE, fitToBox } from "./page";
import type { Page, PageLine, PlacedText, TextBox } from "./page";
import { pageCenteredWidth, textLinesPerPage } from "./paper";
import type { Paper } from "./paper";
import { boldRuns, plainText, uppercaseRuns } from "./styledText";

const TITLE_ROW = 18;
const CORNER_WIDTH = 30;
const BOTTOM_LEFT_COLUMN = -5;
const BLANK_ROWS_BETWEEN_CENTERED_FIELDS = 2;
const BLANK_ROWS_BETWEEN_CORNER_FIELDS = 1;

type Field = readonly (readonly StyledRun[])[];

const BOTTOM_LEFT: TextBox = {
  column: BOTTOM_LEFT_COLUMN,
  width: CORNER_WIDTH,
  align: "left",
};
const BOTTOM_RIGHT: TextBox = {
  column: COLUMNS_PER_LINE - CORNER_WIDTH,
  width: CORNER_WIDTH,
  align: "right",
};

export function scriptTitle(
  frontmatter: Frontmatter | undefined,
  fileName: string,
): string {
  const title = fieldLines(frontmatter?.title)
    .map((line) => plainText(toStyledRuns(line)).trim())
    .filter((line) => line !== "")
    .join(" ");
  return title || fileName;
}

export function layoutTitlePage(
  frontmatter: Frontmatter | undefined,
  fileName: string,
  paper: Paper,
): Page {
  const field = (key: string): Field =>
    fieldLines(frontmatter?.[key]).map(toStyledRuns);
  const title = field("title");
  const centeredGroups = [
    (title.length ? title : [toStyledRuns(fileName)]).map(titleRuns),
    field("credit"),
    field("author"),
    field("source"),
  ];
  const leftCornerGroups = [
    field("notes"),
    field("copyright"),
    field("contact"),
  ];
  const rightCornerGroups = [field("revision"), field("draft_date")];
  const lastRow = textLinesPerPage(paper) - 1;
  const centered = placeFromTop(centeredGroups, centeredBox(paper), lastRow);
  const firstCornerRow =
    (centered.at(-1)?.row ?? TITLE_ROW) + 1 + BLANK_ROWS_BETWEEN_CORNER_FIELDS;
  return {
    numberLabel: null,
    lines: [
      ...centered,
      ...placeAtBottom(leftCornerGroups, BOTTOM_LEFT, {
        firstRow: firstCornerRow,
        lastRow,
      }),
      ...placeAtBottom(rightCornerGroups, BOTTOM_RIGHT, {
        firstRow: firstCornerRow,
        lastRow,
      }),
    ],
  };
}

export function fieldLines(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(fieldLines);
  if (value instanceof Date) return [value.toISOString().slice(0, 10)];
  if (typeof value === "number") return [String(value)];
  if (typeof value !== "string") return [];
  return value
    .normalize("NFC")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function centeredBox(paper: Paper): TextBox {
  return { column: 0, width: pageCenteredWidth(paper), align: "center" };
}

function titleRuns(runs: readonly StyledRun[]): StyledRun[] {
  return boldRuns(uppercaseRuns(runs));
}

function placeFromTop(
  groups: readonly Field[],
  box: TextBox,
  lastRow: number,
): PageLine[] {
  return placeGroups(
    groups,
    box,
    TITLE_ROW,
    BLANK_ROWS_BETWEEN_CENTERED_FIELDS,
  ).filter((line) => line.row <= lastRow);
}

interface RowRange {
  readonly firstRow: number;
  readonly lastRow: number;
}

function placeAtBottom(
  groups: readonly Field[],
  box: TextBox,
  { firstRow, lastRow }: RowRange,
): PageLine[] {
  const placed = placeGroups(groups, box, 0, BLANK_ROWS_BETWEEN_CORNER_FIELDS);
  const shift = lastRow - (placed.at(-1)?.row ?? 0);
  return placed
    .map((line) => ({ ...line, row: line.row + shift }))
    .filter((line) => line.row >= firstRow);
}

function placeGroups(
  groups: readonly Field[],
  box: TextBox,
  firstRow: number,
  blankRowsBetween: number,
): PageLine[] {
  const lines: PageLine[] = [];
  let row = firstRow;
  for (const group of groups.filter((field) => field.length)) {
    for (const line of boxLines(group, box))
      lines.push({ row: row++, ...line });
    row += blankRowsBetween;
  }
  return lines;
}

function boxLines(field: Field, box: TextBox): PlacedText[] {
  return field.flatMap((runs) =>
    fitToBox(runs, box).map(({ column, runs: line }) => ({
      column,
      runs: line,
    })),
  );
}
