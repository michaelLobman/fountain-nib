import { extractFountainLines } from "./markdownRegions";
import type { Frontmatter } from "./noteProperties";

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

const FIELD_ALIASES: readonly (readonly [string, string])[] = [
  ["author", "authors"],
  ["draft_date", "date"],
];

export function mergeTitleFields(
  frontmatter: Frontmatter | undefined,
  titlePage: Frontmatter,
): Frontmatter {
  const fromProperties = withCanonicalNames(
    Object.fromEntries(
      Object.entries(frontmatter ?? {}).map(([key, value]) => [
        fieldName(key),
        value,
      ]),
    ),
  );
  return { ...fromProperties, ...withCanonicalNames(titlePage) };
}

function withCanonicalNames(fields: Frontmatter): Frontmatter {
  const renamed: Record<string, unknown> = { ...fields };
  for (const [name, alias] of FIELD_ALIASES) {
    if (!(alias in renamed)) continue;
    renamed[name] ??= renamed[alias];
    Reflect.deleteProperty(renamed, alias);
  }
  return renamed;
}

export function findTitlePage(
  texts: readonly (string | null)[],
): LineRange | null {
  const block = findFirstBlock(texts);
  const firstLine = block ? texts[block.from] : null;
  return firstLine && opensTitlePage(firstLine) ? block : null;
}

export function findFirstBlock(
  texts: readonly (string | null)[],
): LineRange | null {
  const from = texts.findIndex((text) => text !== null && text.trim() !== "");
  if (from === -1) return null;
  let to = from + 1;
  while (to < texts.length && texts[to]?.trim()) to++;
  return { from, to };
}

export function readTitlePage(lines: readonly string[]): Frontmatter {
  const fountainLines = extractFountainLines(lines);
  const range = findTitlePage(fountainLines.map((line) => line?.text ?? null));
  if (!range) return {};
  return parseFields(
    fountainLines
      .slice(range.from, range.to)
      .map((line) => line?.printText ?? ""),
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
