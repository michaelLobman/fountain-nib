export interface TextRange {
  readonly from: number;
  readonly to: number;
}

const UNDERLINE =
  /(?<![\p{L}\p{N}_\\])_(?=[^\s_])(?:[^_\\]|\\.)*?(?<![\s\\])_(?![\p{L}\p{N}_])/gu;
export const INLINE_CODE = /(`+)(.+?)(?<!`)\1(?!`)/g;
const URL = /\b[a-z][\w+.-]*:\/\/\S*/gi;

export function findUnderlineRanges(text: string): TextRange[] {
  const prose = blankOut(blankOut(text, INLINE_CODE), URL);
  return [...prose.matchAll(UNDERLINE)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}

function blankOut(text: string, pattern: RegExp): string {
  return text.replace(pattern, (match) => " ".repeat(match.length));
}
