import { INLINE_CODE } from "./emphasis";
import type { TextRange } from "./emphasis";

const FRONTMATTER_FENCE = /^---\s*$/;
const CODE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const ATX_HEADING = /^ {0,3}#{1,6}(?:\s|$)/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)\s*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const BLOCKQUOTE = /^ {0,3}>/;
const SYNOPSIS = /^ {0,3}=(?!=)\s*\S/;
const COMMENT_CLOSERS: ReadonlyMap<string, string> = new Map([
  ["%%", "%%"],
  ["/*", "*/"],
]);
const BONEYARD_CLOSER = "*/";
const NO_RANGES: readonly TextRange[] = [];
const LEADING_SPACE = /^\s+/;
const TRAILING_SPACE = /\s$/;

export interface FountainText {
  readonly text: string;
  readonly printText: string;
}

interface CommentDelimiter {
  readonly index: number;
  readonly length: number;
  readonly closer: string | null;
}

interface OpenFence {
  readonly char: string;
  readonly length: number;
}

export interface ScanState {
  readonly fence: OpenFence | null;
  readonly comment: string | null;
}

export const INITIAL_SCAN_STATE: ScanState = { fence: null, comment: null };

export interface ScannedLines {
  readonly texts: (FountainText | null)[];
  readonly boneyards: (readonly TextRange[])[];
  readonly states: ScanState[];
  readonly unclosedFrontmatter: boolean;
}

export function extractFountainLines(
  lines: readonly string[],
): (FountainText | null)[] {
  return scanFountainLines(lines).texts;
}

export function scanFountainLines(lines: readonly string[]): ScannedLines {
  const frontmatterEnd = findFrontmatterEnd(lines);
  return {
    ...scan(lines, INITIAL_SCAN_STATE, frontmatterEnd),
    unclosedFrontmatter: frontmatterEnd === -1 && opensFrontmatter(lines),
  };
}

export function scanPassage(
  lines: readonly string[],
  start: ScanState,
): Omit<ScannedLines, "unclosedFrontmatter"> {
  return scan(lines, start, -1);
}

export function sameScanState(a: ScanState, b: ScanState): boolean {
  return (
    a.comment === b.comment &&
    a.fence?.char === b.fence?.char &&
    a.fence?.length === b.fence?.length
  );
}

function scan(
  lines: readonly string[],
  start: ScanState,
  frontmatterEnd: number,
): Omit<ScannedLines, "unclosedFrontmatter"> {
  const states: ScanState[] = [];
  const boneyards: (readonly TextRange[])[] = [];
  let state = start;
  const texts = lines.map((line, i) => {
    if (i <= frontmatterEnd) {
      states.push(state);
      boneyards.push(NO_RANGES);
      return null;
    }
    const scanned = scanLine(line, state);
    state = scanned.state;
    states.push(state);
    boneyards.push(scanned.boneyard);
    return scanned.text;
  });
  removeSetextHeadingsAndRules(texts);
  return { texts, boneyards, states };
}

interface ScannedLine {
  readonly text: FountainText | null;
  readonly boneyard: readonly TextRange[];
  readonly state: ScanState;
}

function scanLine(line: string, state: ScanState): ScannedLine {
  if (state.fence) {
    const fence = closesFence(line, state.fence) ? null : state.fence;
    return { text: null, boneyard: NO_RANGES, state: { fence, comment: null } };
  }
  if (state.comment === null) {
    const fence = parseFenceOpening(line);
    if (fence) {
      return {
        text: null,
        boneyard: NO_RANGES,
        state: { fence, comment: null },
      };
    }
  }
  const masked = maskComments(line, state.comment);
  return {
    text: toFountainText(line, masked),
    boneyard: masked.boneyard,
    state: { fence: null, comment: masked.openComment },
  };
}

function removeSetextHeadingsAndRules(texts: (FountainText | null)[]): void {
  texts.forEach((line, i) => {
    if (line === null) return;
    if (SETEXT_UNDERLINE.test(line.text) && isParagraphText(texts[i - 1])) {
      for (let j = i - 1; isParagraphText(texts[j]); j--) texts[j] = null;
      texts[i] = null;
    } else if (THEMATIC_BREAK.test(line.text)) {
      texts[i] = null;
    }
  });
}

function isParagraphText(line: FountainText | null | undefined): boolean {
  return !!line?.text.trim() && !BLOCKQUOTE.test(line.text);
}

function toFountainText(
  original: string,
  masked: FountainText,
): FountainText | null {
  const isCommentOnly = masked.text.trim() === "" && original.trim() !== "";
  if (
    isCommentOnly ||
    ATX_HEADING.test(masked.text) ||
    SYNOPSIS.test(masked.text)
  ) {
    return null;
  }
  return masked;
}

function maskComments(
  line: string,
  startsInComment: string | null,
): FountainText & {
  readonly openComment: string | null;
  readonly boneyard: readonly TextRange[];
} {
  let text = "";
  let printText = "";
  const boneyard: TextRange[] = [];
  const markBoneyard = (from: number, to: number): void => {
    const last = boneyard.at(-1);
    if (last?.to === from)
      boneyard[boneyard.length - 1] = { from: last.from, to };
    else if (from < to) boneyard.push({ from, to });
  };
  let closer = startsInComment;
  let followsComment = startsInComment !== null;
  let position = 0;
  while (position < line.length) {
    const delimiter = nextCommentDelimiter(line, position, closer);
    const segmentEnd = delimiter?.index ?? line.length;
    const segment = line.slice(position, segmentEnd);
    if (closer !== null) {
      text += " ".repeat(segment.length);
      if (closer === BONEYARD_CLOSER) markBoneyard(position, segmentEnd);
    } else {
      text += segment;
      printText += followsComment
        ? joinAfterComment(printText, segment)
        : segment;
    }
    if (!delimiter) break;
    text += " ".repeat(delimiter.length);
    if (closer === BONEYARD_CLOSER || delimiter.closer === BONEYARD_CLOSER) {
      markBoneyard(delimiter.index, delimiter.index + delimiter.length);
    }
    followsComment = closer !== null;
    closer = delimiter.closer;
    position = delimiter.index + delimiter.length;
  }
  return {
    text,
    printText,
    openComment: closer,
    boneyard: boneyard.length ? boneyard : NO_RANGES,
  };
}

function nextCommentDelimiter(
  line: string,
  position: number,
  closer: string | null,
): CommentDelimiter | null {
  if (closer !== null) {
    const index = line.indexOf(closer, position);
    return index === -1 ? null : { index, length: closer.length, closer: null };
  }
  const code = inlineCodeRanges(line);
  let next: CommentDelimiter | null = null;
  for (const [opener, openerCloser] of COMMENT_CLOSERS) {
    const index = indexOutsideCode(line, opener, position, code);
    if (index !== -1 && (!next || index < next.index)) {
      next = { index, length: opener.length, closer: openerCloser };
    }
  }
  return next;
}

function inlineCodeRanges(line: string): TextRange[] {
  return [...line.matchAll(INLINE_CODE)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}

function indexOutsideCode(
  line: string,
  search: string,
  position: number,
  code: readonly TextRange[],
): number {
  let index = line.indexOf(search, position);
  for (;;) {
    if (index === -1) return -1;
    const span = code.find(({ from, to }) => index >= from && index < to);
    if (!span) return index;
    index = line.indexOf(search, span.to);
  }
}

function joinAfterComment(before: string, segment: string): string {
  return TRAILING_SPACE.test(before) || before === ""
    ? segment.replace(LEADING_SPACE, "")
    : segment;
}

function opensFrontmatter(lines: readonly string[]): boolean {
  return FRONTMATTER_FENCE.test(lines[0] ?? "");
}

function findFrontmatterEnd(lines: readonly string[]): number {
  if (!opensFrontmatter(lines)) return -1;
  return lines.findIndex((line, i) => i > 0 && FRONTMATTER_FENCE.test(line));
}

function parseFenceOpening(line: string): OpenFence | null {
  const [opener, fence] = CODE_FENCE_OPEN.exec(line) ?? [];
  if (opener === undefined || fence === undefined) return null;
  const char = fence.charAt(0);
  const infoString = line.slice(opener.length);
  if (char === "`" && infoString.includes("`")) return null;
  return { char, length: fence.length };
}

function closesFence(line: string, fence: OpenFence): boolean {
  const trimmed = line.replace(/^ {0,3}/, "").trimEnd();
  return (
    trimmed.length >= fence.length &&
    trimmed === fence.char.repeat(trimmed.length)
  );
}
