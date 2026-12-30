import { INLINE_CODE } from "../fountain/emphasis";
import {
  closesFence,
  findFrontmatterEnd,
  parseFenceOpening,
} from "../fountain/markdownRegions";
import type { OpenFence } from "../fountain/markdownRegions";

export const CARD_COLORS = [
  "sky",
  "orange",
  "green",
  "yellow",
  "purple",
] as const;

export type CardColor = (typeof CARD_COLORS)[number];

export const GAP_FILL = "gap";

export type CardFill = CardColor | typeof GAP_FILL;

const DEFAULT_CARD_COLOR: CardColor = "sky";

export interface Card {
  readonly title: string;
  readonly description: string;
  readonly color: CardFill;
  readonly source?: string;
}

export interface Column {
  readonly name: string;
  readonly hidden: string;
  readonly source?: string;
}

export type BoardItem = Card | Column;

export interface Board {
  readonly preamble: string;
  readonly items: readonly BoardItem[];
}

interface Heading {
  readonly line: number;
  readonly kind: "column" | "card";
}

export interface CardHeading {
  readonly line: number;
  readonly color: CardFill;
}

export const EMPTY_CARD: Card = {
  title: "",
  description: "",
  color: DEFAULT_CARD_COLOR,
};

export const EMPTY_SPOT: Card = {
  title: "",
  description: "",
  color: GAP_FILL,
};

export const NEW_COLUMN: Column = { name: "", hidden: "\n" };

const COLUMN_HEADING = /^ {0,3}#(?:[ \t](.*))?$/s;
const CARD_HEADING = /^ {0,3}##(?:[ \t](.*))?$/s;
const COLOR_MARKER = /(?:^|[ \t])%%([a-z]+)%%$/i;
const COMMENT_MARK = "%%";
const LINES = /[^\n]*\n|[^\n]+$/g;
const LINE_ENDING = /\r?\n?$/;
const BLANK = /^[ \t]*$/;
const LINE_BREAKS = /[ \t]*[\r\n\u2028\u2029]+[ \t]*/g;

export function parseBoard(text: string): Board {
  const lines = linesOf(text);
  const headings = findHeadings(lines.map(withoutEnding));
  return {
    preamble: lines.slice(0, headings[0]?.line ?? lines.length).join(""),
    items: headings.map(({ line, kind }, i) => {
      const own = lines.slice(line, headings[i + 1]?.line ?? lines.length);
      return kind === "column" ? columnFrom(own) : cardFrom(own);
    }),
  };
}

export function writeBoard(board: Board): string {
  const pieces: string[] = [];
  let endsLine = true;
  for (const piece of [board.preamble, ...board.items.map(itemText)]) {
    if (piece === "") continue;
    if (!endsLine) pieces.push("\n");
    pieces.push(piece);
    endsLine = piece.endsWith("\n");
  }
  return pieces.join("");
}

export function normalizeBoard(board: Board): Board {
  return parseBoard(writeBoard(board));
}

export function cardHeadings(lines: readonly string[]): CardHeading[] {
  return findHeadings(lines)
    .filter(({ kind }) => kind === "card")
    .map(({ line }) => ({
      line,
      color: headingParts(lines[line] ?? "").color,
    }));
}

export function isColumn(item: BoardItem): item is Column {
  return "name" in item;
}

export function isCard(item: BoardItem): item is Card {
  return !isColumn(item);
}

export function isGap(card: Card): boolean {
  return card.color === GAP_FILL;
}

export function isBlank(card: Card): boolean {
  return card.title.trim() === "" && card.description.trim() === "";
}

export function singleLineTitle(title: string): string {
  return title.replace(LINE_BREAKS, " ");
}

export function cardColorNamed(name: string): CardColor | undefined {
  const lower = name.toLowerCase();
  return CARD_COLORS.find((color) => color === lower);
}

export function changedCard(
  card: Card,
  changes: Partial<Pick<Card, "title" | "description" | "color">>,
): Card {
  return {
    title: changes.title ?? card.title,
    description: changes.description ?? card.description,
    color: changes.color ?? card.color,
  };
}

export function savedForm(item: BoardItem): BoardItem {
  return parseBoard(itemText(item)).items[0] ?? item;
}

export function sameItems(
  a: readonly BoardItem[],
  b: readonly BoardItem[],
): boolean {
  return (
    a.length === b.length &&
    a.every((item, i) => {
      const other = b[i];
      return other !== undefined && sameItem(item, other);
    })
  );
}

export function sameItem(a: BoardItem, b: BoardItem): boolean {
  if (isColumn(a)) {
    return (
      isColumn(b) &&
      a.name === b.name &&
      withoutEnding(a.hidden) === withoutEnding(b.hidden)
    );
  }
  return isCard(b) && sameCard(a, b);
}

function sameCard(a: Card, b: Card): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.color === b.color
  );
}

function findHeadings(lines: readonly string[]): Heading[] {
  const headings: Heading[] = [];
  let fence: OpenFence | null = null;
  let inComment = false;
  for (let i = findFrontmatterEnd(lines) + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (fence) {
      if (closesFence(line, fence)) fence = null;
      continue;
    }
    if (!inComment) {
      fence = parseFenceOpening(line);
      if (fence) continue;
      if (CARD_HEADING.test(line)) headings.push({ line: i, kind: "card" });
      else if (COLUMN_HEADING.test(line)) {
        headings.push({ line: i, kind: "column" });
      }
    }
    if (commentMarks(line) % 2 === 1) inComment = !inComment;
  }
  return headings;
}

function commentMarks(line: string): number {
  const outsideCode = line.replace(INLINE_CODE, (code) =>
    " ".repeat(code.length),
  );
  return outsideCode.split(COMMENT_MARK).length - 1;
}

function columnFrom(lines: readonly string[]): Column {
  const [heading = "", ...hidden] = lines;
  return {
    name: (COLUMN_HEADING.exec(withoutEnding(heading))?.[1] ?? "").trim(),
    hidden: hidden.join(""),
    source: lines.join(""),
  };
}

function cardFrom(lines: readonly string[]): Card {
  const [heading = "", ...body] = lines;
  const { title, color } = headingParts(withoutEnding(heading));
  const description = descriptionFrom(body.map(withoutEnding));
  return {
    title,
    description,
    color:
      color === GAP_FILL && description !== "" ? DEFAULT_CARD_COLOR : color,
    source: lines.join(""),
  };
}

function headingParts(line: string): Pick<Card, "title" | "color"> {
  const text = (CARD_HEADING.exec(line)?.[1] ?? "").trim();
  const marker = COLOR_MARKER.exec(text);
  const color = cardFillNamed(marker?.[1] ?? "");
  if (!marker || !color) return { title: text, color: DEFAULT_CARD_COLOR };
  const title = text.slice(0, marker.index).trim();
  return {
    title,
    color: color === GAP_FILL && title !== "" ? DEFAULT_CARD_COLOR : color,
  };
}

function cardFillNamed(name: string): CardFill | undefined {
  return name.toLowerCase() === GAP_FILL ? GAP_FILL : cardColorNamed(name);
}

function descriptionFrom(lines: readonly string[]): string {
  let start = 0;
  let end = lines.length;
  while (start < end && BLANK.test(lines[start] ?? "")) start++;
  while (end > start && BLANK.test(lines[end - 1] ?? "")) end--;
  return lines.slice(start, end).join("\n");
}

function itemText(item: BoardItem): string {
  const { source } = item;
  if (source !== undefined) {
    const lines = linesOf(source);
    const original = isColumn(item) ? columnFrom(lines) : cardFrom(lines);
    if (sameItem(original, item)) return source;
  }
  return isColumn(item) ? columnText(item) : cardText(item);
}

function columnText({ name, hidden }: Column): string {
  return `${name === "" ? "#" : `# ${name}`}\n${hidden}`;
}

function cardText(card: Card): string {
  const description = card.description === "" ? "" : `\n${card.description}\n`;
  return `${headingLine(card)}\n${description}\n`;
}

function headingLine({ title, color }: Card): string {
  const marker = color === DEFAULT_CARD_COLOR ? "" : ` %%${color}%%`;
  return `##${title === "" ? "" : ` ${title}`}${marker}`;
}

function linesOf(text: string): string[] {
  return text.match(LINES) ?? [];
}

function withoutEnding(line: string): string {
  return line.replace(LINE_ENDING, "");
}
