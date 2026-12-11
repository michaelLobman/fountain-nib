const HYPHEN = "-";
const EN_DASH = "–";
const EM_DASH = "—";
const ELLIPSIS = "…";
const QUESTION_MARK = "?";

const BREAKS_AFTER = new Set([
  HYPHEN,
  EN_DASH,
  EM_DASH,
  ELLIPSIS,
  QUESTION_MARK,
]);
const HOLDS_A_FOLLOWING_EM_DASH = new Set([
  " ",
  EM_DASH,
  "(",
  "[",
  "{",
  "“",
  "”",
  "‘",
  "’",
  '"',
  "'",
]);
const LETTER_OR_DIGIT = /[\p{L}\p{N}]/u;
const DIGIT = /\p{N}/u;

export function canBreakBefore(text: string, index: number): boolean {
  const before = text[index - 1];
  const after = text[index];
  if (before === undefined || after === undefined) return false;
  if (before === " " || after === " ") return false;
  if (after === EM_DASH) return !HOLDS_A_FOLLOWING_EM_DASH.has(before);
  if (!BREAKS_AFTER.has(before)) return false;
  if (after === HYPHEN) return before === HYPHEN || before === QUESTION_MARK;
  if (after === "(") return before !== QUESTION_MARK;
  if (!LETTER_OR_DIGIT.test(after)) return false;
  return !(
    before === HYPHEN &&
    DIGIT.test(after) &&
    startsWord(text, index - 1)
  );
}

function startsWord(text: string, index: number): boolean {
  return index === 0 || text[index - 1] === " ";
}
