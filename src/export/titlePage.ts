import { toStyledRuns } from "../fountain/inlineText";
import type { Frontmatter } from "../fountain/scriptNote";
import { COLUMNS_PER_LINE, LINES_PER_PAGE, fitToBox } from "./page";
import type { Page, PageLine, PlacedText, TextBox } from "./page";

const TITLE_ROW = 18;
const CORNER_WIDTH = 30;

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
  return fieldLines(frontmatter?.title).join(" ") || fileName;
}

export function layoutTitlePage(
  frontmatter: Frontmatter | undefined,
  fileName: string,
): Page {
  const titleLines = fieldLines(frontmatter?.title);
  const centeredGroups = [
    titleLines.length ? titleLines : [fileName],
    fieldLines(frontmatter?.credit),
    fieldLines(frontmatter?.author ?? frontmatter?.authors),
  ];
  return {
    numberLabel: null,
    lines: [
      ...placeFromTop(centeredGroups, CENTERED),
      ...placeAtBottom(fieldLines(frontmatter?.contact), BOTTOM_LEFT),
      ...placeAtBottom(fieldLines(frontmatter?.draft_date), BOTTOM_RIGHT),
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
  const lines: PageLine[] = [];
  let row = TITLE_ROW;
  for (const group of groups.filter((texts) => texts.length)) {
    for (const line of boxLines(group, box))
      lines.push({ row: row++, ...line });
    row++;
  }
  return lines;
}

function placeAtBottom(texts: readonly string[], box: TextBox): PageLine[] {
  const lines = boxLines(texts, box);
  const firstRow = LINES_PER_PAGE - lines.length;
  return lines.map((line, index) => ({ row: firstRow + index, ...line }));
}

function boxLines(texts: readonly string[], box: TextBox): PlacedText[] {
  return texts.flatMap((text) => fitToBox(toStyledRuns(text), box));
}
