export const MAX_PHRASE_WORDS = 4;

export interface LookupTarget {
  readonly from: number;
  readonly to: number;
  readonly text: string;
}

export type TargetResult =
  | { readonly ok: true; readonly target: LookupTarget }
  | { readonly ok: false; readonly reason: "noWord" | "tooManyWords" };

const WORD_CHARACTER = /[\p{L}\p{M}\p{N}'’-]/u;
const EDGE_CHARACTER = /[\p{L}\p{M}\p{N}]/u;
const LETTER = /\p{L}/u;
const PUNCTUATION = /\p{P}/u;

export function findTarget(
  line: string,
  from: number,
  to: number,
): TargetResult {
  return from === to
    ? wordAtCursor(line, from)
    : selectedPhrase(line, from, to);
}

function wordAtCursor(line: string, cursor: number): TargetResult {
  const touching = wordAround(line, cursor);
  if (touching.ok) return touching;
  let before = cursor;
  while (before > 0 && PUNCTUATION.test(line.charAt(before - 1))) before -= 1;
  return before < cursor ? wordAround(line, before) : touching;
}

function wordAround(line: string, cursor: number): TargetResult {
  let from = cursor;
  let to = cursor;
  while (from > 0 && WORD_CHARACTER.test(line.charAt(from - 1))) from -= 1;
  while (to < line.length && WORD_CHARACTER.test(line.charAt(to))) to += 1;
  return targetIn(line, from, to);
}

function selectedPhrase(line: string, from: number, to: number): TargetResult {
  const result = targetIn(line, Math.min(from, to), Math.max(from, to));
  if (!result.ok) return result;
  const words = result.target.text.split(/\s+/);
  return words.length > MAX_PHRASE_WORDS
    ? { ok: false, reason: "tooManyWords" }
    : result;
}

function targetIn(line: string, from: number, to: number): TargetResult {
  let start = from;
  let end = to;
  while (start < end && !EDGE_CHARACTER.test(line.charAt(start))) start += 1;
  while (end > start && !EDGE_CHARACTER.test(line.charAt(end - 1))) end -= 1;
  const text = line.slice(start, end);
  if (!LETTER.test(text)) return { ok: false, reason: "noWord" };
  return { ok: true, target: { from: start, to: end, text } };
}
