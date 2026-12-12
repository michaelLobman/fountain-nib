import { classifyLines, isForcedCharacter } from "../fountain/classify";
import type { ClassifiedLine, LineKind } from "../fountain/classify";
import { toStyledRuns } from "../fountain/inlineText";
import type { StyledRun } from "../fountain/inlineText";
import { COLUMNS_PER_LINE, fitToBox } from "./page";
import type { FittedText, Page, PageLine, TextBox } from "./page";
import { LINES_KEPT_FOR_MORE, textLinesPerPage } from "./paper";
import type { Paper } from "./paper";
import { boldRuns, plainRun, plainText, uppercaseRuns } from "./styledText";

type ElementKind = Exclude<
  LineKind,
  "markdown" | "blank" | "titlePage" | "pageBreak"
>;

const FULL_WIDTH: TextBox = {
  column: 0,
  width: COLUMNS_PER_LINE,
  align: "left",
};

export const ELEMENT_BOXES: Readonly<Record<ElementKind, TextBox>> = {
  sceneHeading: FULL_WIDTH,
  action: { ...FULL_WIDTH, keepsIndent: true },
  character: { column: 20, width: 40, align: "left" },
  dialogue: { column: 10, width: 35, align: "left" },
  parenthetical: { column: 14, width: 25, align: "left" },
  transition: { column: 0, width: COLUMNS_PER_LINE, align: "right" },
  fadeIn: FULL_WIDTH,
  centered: { column: 0, width: COLUMNS_PER_LINE, align: "center" },
};

const MIN_LINES_PER_PART = 2;
const MORE = "(MORE)";
const CONTINUED = "(CONT'D)";
const ENDS_WITH_CONTINUED = /\(CONT['’]D\)\s*$/i;
const PAGE_BREAK = Symbol("page break");
const ROW_ENDS_SENTENCE = /[.?!…—-][)"'”’]*$/;
const ACTION_FORCING_MARK = /^(\s*)!(?!\[)/;
const BLANK_ROWS_BETWEEN_BLOCKS = 1;
const BLANK_ROWS_BEFORE_SCENE_HEADING = 2;

type Row = FittedText;

interface Block {
  readonly rows: readonly Row[];
  readonly blankRowsBefore: number;
  readonly minRowsOnPage: number;
  readonly keepWithNext: boolean;
  readonly keepWithPrevious: boolean;
  readonly split: (freeRows: number) => SplitBlock | null;
}

interface SplitBlock {
  readonly head: readonly Row[];
  readonly tail: Block;
}

interface DialogueRow {
  readonly row: Row;
  readonly canBreakAfter: boolean;
}

type LayoutItem = Block | typeof PAGE_BREAK;

export function layoutScript(lines: readonly string[], paper: Paper): Page[] {
  const items = toLayoutItems(classifyLines(lines));
  return paginate(items, textLinesPerPage(paper)).map((rows, index) =>
    toPage(rows, index + 1),
  );
}

function toLayoutItems(lines: readonly ClassifiedLine[]): LayoutItem[] {
  const items: LayoutItem[] = [];
  let index = 0;
  while (index < lines.length) {
    const group = takeGroup(lines, index);
    index += group.length;
    const item = toLayoutItem(group);
    if (item) items.push(item);
  }
  return items;
}

function takeGroup(
  lines: readonly ClassifiedLine[],
  start: number,
): readonly ClassifiedLine[] {
  const first = lines[start];
  if (!first) return [];
  const belongs = groupMembership(first.kind);
  let end = start + 1;
  while (end < lines.length && belongs(lines[end]?.kind)) end++;
  return lines.slice(start, end);
}

function groupMembership(kind: LineKind): (next?: LineKind) => boolean {
  switch (kind) {
    case "character":
      return (next) => next === "dialogue" || next === "parenthetical";
    case "action":
    case "centered":
      return (next) => next === kind;
    default:
      return () => false;
  }
}

function toLayoutItem(group: readonly ClassifiedLine[]): LayoutItem | null {
  const [first, ...rest] = group;
  if (!first) return null;
  switch (first.kind) {
    case "markdown":
    case "blank":
    case "titlePage":
      return null;
    case "pageBreak":
      return PAGE_BREAK;
    case "sceneHeading":
      return nonEmpty(sceneHeadingRows(first.printText), sceneHeadingBlock);
    case "transition":
      return nonEmpty(
        transitionRows(first.kind, first.printText),
        transitionBlock,
      );
    case "fadeIn":
      return nonEmpty(transitionRows(first.kind, first.printText), fixedBlock);
    case "character":
      return dialogueItem(first, rest);
    case "centered":
      return nonEmpty(
        group.flatMap((line) => centeredRows(line.printText)),
        splittableBlock,
      );
    case "action":
      return nonEmpty(
        group.flatMap((line) => actionRows(line.printText)),
        splittableBlock,
      );
    case "dialogue":
    case "parenthetical":
      return nonEmpty(
        elementRows(first.kind, first.printText),
        splittableBlock,
      );
  }
}

function nonEmpty(
  rows: readonly Row[],
  toBlock: (rows: readonly Row[]) => Block,
): Block | null {
  return rows.length ? toBlock(rows) : null;
}

function sceneHeadingRows(text: string): Row[] {
  const heading = stripPrefix(text.trim(), ".");
  return fitToBox(
    boldRuns(uppercaseRuns(toStyledRuns(heading))),
    ELEMENT_BOXES.sceneHeading,
  );
}

function transitionRows(kind: "transition" | "fadeIn", text: string): Row[] {
  const transition = toStyledRuns(stripPrefix(text, ">").trim());
  return fitToBox(boldRuns(uppercaseRuns(transition)), ELEMENT_BOXES[kind]);
}

function actionRows(text: string): Row[] {
  const indented = text.trimEnd().replace(ACTION_FORCING_MARK, "$1");
  return fitToBox(toStyledRuns(indented), ELEMENT_BOXES.action);
}

function centeredRows(text: string): Row[] {
  return elementRows("centered", text.trim().slice(1, -1));
}

function elementRows(kind: ElementKind, text: string): Row[] {
  return fitToBox(toStyledRuns(text.trim()), ELEMENT_BOXES[kind]);
}

function stripPrefix(text: string, prefix: string): string {
  const trimmed = text.trim();
  return trimmed.startsWith(prefix) ? trimmed.slice(prefix.length) : trimmed;
}

function dialogueItem(
  character: ClassifiedLine,
  speech: readonly ClassifiedLine[],
): Block | null {
  const name = characterNameRuns(character);
  const body = speech.flatMap(toDialogueRows);
  const header = fitToBox(name, ELEMENT_BOXES.character);
  if (!body.length) return nonEmpty(header, fixedBlock);
  const continuedHeader = fitToBox(
    withContinued(name),
    ELEMENT_BOXES.character,
  );
  return dialogueBlock(header, body, continuedHeader);
}

function characterNameRuns(character: ClassifiedLine): StyledRun[] {
  if (isForcedCharacter(character)) {
    return toStyledRuns(stripPrefix(character.printText, "@"));
  }
  return uppercaseRuns(toStyledRuns(character.printText.trim()));
}

function toDialogueRows(line: ClassifiedLine): DialogueRow[] {
  const kind = line.kind === "parenthetical" ? "parenthetical" : "dialogue";
  return elementRows(kind, line.printText).map((row) => ({
    row,
    canBreakAfter: kind === "dialogue" && !row.endsMidWord,
  }));
}

function withContinued(name: readonly StyledRun[]): StyledRun[] {
  if (ENDS_WITH_CONTINUED.test(plainText(name))) return [...name];
  return [...name, plainRun(` ${CONTINUED}`)];
}

function dialogueBlock(
  header: readonly Row[],
  body: readonly DialogueRow[],
  continuedHeader: readonly Row[],
): Block {
  const rows = [...header, ...body.map((line) => line.row)];
  const splitPoints = dialogueSplitPoints(body);
  const firstSplit = splitPoints[0];
  const more = fitToBox([plainRun(MORE)], ELEMENT_BOXES.character);

  return {
    rows,
    blankRowsBefore: BLANK_ROWS_BETWEEN_BLOCKS,
    keepWithNext: false,
    keepWithPrevious: false,
    minRowsOnPage:
      firstSplit === undefined
        ? rows.length
        : header.length + firstSplit + more.length - LINES_KEPT_FOR_MORE,
    split: (freeRows) => {
      const bodyRowsThatFit =
        freeRows + LINES_KEPT_FOR_MORE - header.length - more.length;
      const splitAt = bestDialogueSplit(
        body,
        splitPoints.filter((point) => point <= bodyRowsThatFit),
      );
      if (splitAt === undefined) return null;
      return {
        head: [...rows.slice(0, header.length + splitAt), ...more],
        tail: dialogueBlock(
          continuedHeader,
          body.slice(splitAt),
          continuedHeader,
        ),
      };
    },
  };
}

function bestDialogueSplit(
  body: readonly DialogueRow[],
  candidates: readonly number[],
): number | undefined {
  const atSentenceEnd = candidates.filter((point) =>
    ROW_ENDS_SENTENCE.test(plainText(body[point - 1]?.row.runs ?? [])),
  );
  return atSentenceEnd.at(-1) ?? candidates.at(-1);
}

function dialogueSplitPoints(body: readonly DialogueRow[]): number[] {
  return splitPoints(
    body.length,
    (count) => body[count - 1]?.canBreakAfter ?? false,
  );
}

function rowSplitPoints(rows: readonly Row[]): number[] {
  return splitPoints(
    rows.length,
    (count) => rows[count - 1]?.endsMidWord === false,
  );
}

function splitPoints(
  rowCount: number,
  canBreakAfterRow: (count: number) => boolean,
): number[] {
  const points: number[] = [];
  for (
    let count = MIN_LINES_PER_PART;
    count <= rowCount - MIN_LINES_PER_PART;
    count++
  ) {
    if (canBreakAfterRow(count)) points.push(count);
  }
  return points;
}

function fixedBlock(rows: readonly Row[]): Block {
  return {
    rows,
    blankRowsBefore: BLANK_ROWS_BETWEEN_BLOCKS,
    keepWithNext: false,
    keepWithPrevious: false,
    minRowsOnPage: rows.length,
    split: () => null,
  };
}

function transitionBlock(rows: readonly Row[]): Block {
  return { ...fixedBlock(rows), keepWithPrevious: true };
}

function sceneHeadingBlock(rows: readonly Row[]): Block {
  return {
    ...fixedBlock(rows),
    blankRowsBefore: BLANK_ROWS_BEFORE_SCENE_HEADING,
    keepWithNext: true,
  };
}

function splittableBlock(rows: readonly Row[]): Block {
  const splitPoints = rowSplitPoints(rows);
  return {
    rows,
    blankRowsBefore: BLANK_ROWS_BETWEEN_BLOCKS,
    keepWithNext: false,
    keepWithPrevious: false,
    minRowsOnPage: splitPoints[0] ?? rows.length,
    split: (freeRows) => {
      const splitAt = splitPoints.filter((point) => point <= freeRows).at(-1);
      if (splitAt === undefined) return null;
      return {
        head: rows.slice(0, splitAt),
        tail: splittableBlock(rows.slice(splitAt)),
      };
    },
  };
}

function paginate(
  items: readonly LayoutItem[],
  linesPerPage: number,
): (Row | null)[][] {
  const pages: (Row | null)[][] = [];
  let current: (Row | null)[] = [];

  const startNewPage = (): void => {
    if (current.length) pages.push(current);
    current = [];
  };
  const blankRowsAbove = (block: Block): number =>
    current.length ? block.blankRowsBefore : 0;
  const place = (block: Block, rows: readonly Row[]): void => {
    for (let i = blankRowsAbove(block); i > 0; i--) current.push(null);
    current.push(...rows);
  };

  items.forEach((item, index) => {
    if (item === PAGE_BREAK) {
      startNewPage();
      return;
    }
    let block = item;
    for (;;) {
      const freeRows = linesPerPage - current.length - blankRowsAbove(block);
      if (rowsNeeded(block, items, index + 1) <= freeRows) {
        place(block, block.rows);
        return;
      }
      const piece = block.split(freeRows);
      if (piece) {
        place(block, piece.head);
        startNewPage();
        block = piece.tail;
      } else if (current.length) {
        startNewPage();
      } else {
        place(block, block.rows.slice(0, linesPerPage));
        const overflow = block.rows.slice(linesPerPage);
        if (!overflow.length) return;
        startNewPage();
        block = fixedBlock(overflow);
      }
    }
  });
  startNewPage();
  return pages;
}

function rowsNeeded(
  block: Block,
  items: readonly LayoutItem[],
  nextIndex: number,
): number {
  const keptRows = rowsKeptWithPrevious(items, nextIndex);
  if (keptRows > 0) return block.rows.length + keptRows;
  const next = items[nextIndex];
  if (!block.keepWithNext || next === undefined || next === PAGE_BREAK) {
    return block.rows.length;
  }
  return block.rows.length + next.blankRowsBefore + next.minRowsOnPage;
}

function rowsKeptWithPrevious(
  items: readonly LayoutItem[],
  start: number,
): number {
  let rows = 0;
  for (let index = start; index < items.length; index++) {
    const item = items[index];
    if (item === undefined || item === PAGE_BREAK || !item.keepWithPrevious) {
      break;
    }
    rows += item.blankRowsBefore + item.rows.length;
  }
  return rows;
}

function toPage(rows: readonly (Row | null)[], pageNumber: number): Page {
  const lines: PageLine[] = [];
  rows.forEach((row, index) => {
    if (row) lines.push({ row: index, column: row.column, runs: row.runs });
  });
  return {
    numberLabel: pageNumber > 1 ? `${String(pageNumber)}.` : null,
    lines,
  };
}
