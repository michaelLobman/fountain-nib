import { toStyledRuns } from "../fountain/inlineText";
import type { Frontmatter } from "../fountain/scriptNote";
import { COLUMNS_PER_LINE, LINES_PER_PAGE, fitToBox } from "./page";
import type { Page, PageLine, PlacedText, TextBox } from "./page";
import { plainText } from "./styledText";

const TITLE_ROW = 18;
const CORNER_WIDTH = 30;
const BLANK_ROWS_BETWEEN_FIELDS = 1;

const CENTERED: TextBox = {
  column: 0,
  width: COLUMNS_PER_LINE,
  align: "center",
};
const BOTTOM_LEFT: TextBox = { column: 0, width: CORNER_WIDTH, align: "left" };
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
): Page {
  const field = (key: string): string[] => fieldLines(frontmatter?.[key]);
  const titleLines = field("title");
  const centeredGroups = [
    titleLines.length ? titleLines : [fileName],
    field("credit"),
    fieldLines(frontmatter?.author ?? frontmatter?.authors),
    field("source"),
  ];
  const leftCornerGroups = [
    field("notes"),
    field("copyright"),
    field("contact"),
  ];
  const rightCornerGroups = [
    field("revision"),
    fieldLines(frontmatter?.draft_date ?? frontmatter?.date),
  ];
  const centered = placeFromTop(centeredGroups, CENTERED);
  const firstCornerRow =
    (centered.at(-1)?.row ?? TITLE_ROW) + 1 + BLANK_ROWS_BETWEEN_FIELDS;
  return {
    numberLabel: null,
    lines: [
      ...centered,
      ...placeAtBottom(leftCornerGroups, BOTTOM_LEFT, firstCornerRow),
      ...placeAtBottom(rightCornerGroups, BOTTOM_RIGHT, firstCornerRow),
    ],
  };
}

export function fieldLines(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(fieldLines);
  if (value instanceof Date) return [value.toISOString().slice(0, 10)];
  if (typeof value === "number") return [String(value)];
  if (typeof value !== "string") return [];
  return value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "");
}

function placeFromTop(
  groups: readonly (readonly string[])[],
  box: TextBox,
): PageLine[] {
  return placeGroups(groups, box, TITLE_ROW).filter(
    (line) => line.row < LINES_PER_PAGE,
  );
}

function placeAtBottom(
  groups: readonly (readonly string[])[],
  box: TextBox,
  firstRow: number,
): PageLine[] {
  const placed = placeGroups(groups, box, 0);
  const lastRow = placed.at(-1)?.row ?? 0;
  const shift = LINES_PER_PAGE - 1 - lastRow;
  return placed
    .map((line) => ({ ...line, row: line.row + shift }))
    .filter((line) => line.row >= firstRow);
}

function placeGroups(
  groups: readonly (readonly string[])[],
  box: TextBox,
  firstRow: number,
): PageLine[] {
  const lines: PageLine[] = [];
  let row = firstRow;
  for (const group of groups.filter((texts) => texts.length)) {
    for (const line of boxLines(group, box))
      lines.push({ row: row++, ...line });
    row += BLANK_ROWS_BETWEEN_FIELDS;
  }
  return lines;
}

function boxLines(texts: readonly string[], box: TextBox): PlacedText[] {
  return texts.flatMap((text) => fitToBox(toStyledRuns(text), box));
}
