/**
 * Finds Fountain underline spans (`_text_`) in a line.
 *
 * Bold and italic (`*`, `**`, `***`) need no help: Obsidian already renders
 * them in Live Preview and Source mode. Underline is the one emphasis whose
 * meaning differs from Markdown, where `_text_` is italic.
 */

export interface TextRange {
  /** Offset of the opening `_`. */
  readonly from: number;
  /** Offset just past the closing `_`. */
  readonly to: number;
}

/**
 * Follows the CommonMark flanking rules closely enough to agree with
 * Obsidian: the opening `_` is not inside a word and is followed by
 * non-space; the closing `_` is preceded by non-space and is not inside a
 * word. So `snake_case_name` is left alone. `\_` is a literal underscore.
 */
const UNDERLINE =
  /(?<![\p{L}\p{N}_\\])_(?=[^\s_])(?:[^_\\]|\\.)*?(?<![\s\\])_(?![\p{L}\p{N}_])/gu;

export function findUnderlineRanges(text: string): TextRange[] {
  return [...text.matchAll(UNDERLINE)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}
