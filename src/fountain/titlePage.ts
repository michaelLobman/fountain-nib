import { extractFountainText } from "./markdownRegions";
import type { Frontmatter } from "./scriptNote";

export interface LineRange {
  readonly from: number;
  readonly to: number;
}

const KEY_VALUE = /^([\p{L}][\p{L} ]*?)\s*:(.*)$/u;
const OPENING_KEYS: ReadonlySet<string> = new Set([
  "title",
  "credit",
  "author",
  "authors",
  "source",
  "draft date",
  "date",
  "contact",
  "copyright",
  "notes",
  "revision",
]);

export function findTitlePage(
  texts: readonly (string | null)[],
): LineRange | null {
  const from = texts.findIndex((text) => text !== null && text.trim() !== "");
  const firstLine = texts[from];
  if (from === -1 || !firstLine || !opensTitlePage(firstLine)) return null;

  let to = from + 1;
  while (to < texts.length && texts[to]?.trim()) to++;
  return { from, to };
}

export function readTitlePage(lines: readonly string[]): Frontmatter {
  const texts = extractFountainText(lines);
  const range = findTitlePage(texts);
  if (!range) return {};
  return parseFields(
    texts.slice(range.from, range.to).map((text) => text ?? ""),
  );
}

function opensTitlePage(text: string): boolean {
  const key = KEY_VALUE.exec(text.trim())?.[1];
  return key !== undefined && OPENING_KEYS.has(key.toLowerCase());
}

function parseFields(lines: readonly string[]): Record<string, string> {
  const fields: Record<string, string[]> = {};
  let current: string[] | null = null;
  for (const line of lines) {
    const match = isIndented(line) ? null : KEY_VALUE.exec(line.trim());
    if (match) {
      current = [];
      fields[fieldName(match[1] ?? "")] = current;
      pushValue(current, match[2]);
    } else if (current) {
      pushValue(current, line);
    }
  }
  return Object.fromEntries(
    Object.entries(fields).map(([key, values]) => [key, values.join("\n")]),
  );
}

function isIndented(line: string): boolean {
  return /^(?: {3}|\t)/.test(line);
}

function pushValue(values: string[], text: string | undefined): void {
  const value = text?.trim();
  if (value) values.push(value);
}

function fieldName(key: string): string {
  return key.trim().toLowerCase().replace(/\s+/g, "_");
}
