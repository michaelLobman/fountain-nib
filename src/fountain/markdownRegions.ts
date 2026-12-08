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

export function extractFountainLines(
  lines: readonly string[],
): (FountainText | null)[] {
  const texts = maskBlocksAndComments(lines);
  removeSetextHeadingsAndRules(texts);
  return texts;
}

function maskBlocksAndComments(
  lines: readonly string[],
): (FountainText | null)[] {
  const frontmatterEnd = findFrontmatterEnd(lines);
  let openFence: OpenFence | null = null;
  let openComment: string | null = null;

  return lines.map((line, i) => {
    if (i <= frontmatterEnd) return null;
    if (openFence) {
      if (closesFence(line, openFence)) openFence = null;
      return null;
    }
    if (openComment === null) {
      openFence = parseFenceOpening(line);
      if (openFence) return null;
    }
    const masked = maskComments(line, openComment);
    openComment = masked.openComment;
    return toFountainText(line, masked);
  });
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
): FountainText & { readonly openComment: string | null } {
  let text = "";
  let printText = "";
  let closer = startsInComment;
  let followsComment = startsInComment !== null;
  let position = 0;
  while (position < line.length) {
    const delimiter = nextCommentDelimiter(line, position, closer);
    const segmentEnd = delimiter?.index ?? line.length;
    const segment = line.slice(position, segmentEnd);
    if (closer !== null) {
      text += " ".repeat(segment.length);
    } else {
      text += segment;
      printText += followsComment
        ? joinAfterComment(printText, segment)
        : segment;
    }
    if (!delimiter) break;
    text += " ".repeat(delimiter.length);
    followsComment = closer !== null;
    closer = delimiter.closer;
    position = delimiter.index + delimiter.length;
  }
  return { text, printText, openComment: closer };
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
  let next: CommentDelimiter | null = null;
  for (const [opener, openerCloser] of COMMENT_CLOSERS) {
    const index = line.indexOf(opener, position);
    if (index !== -1 && (!next || index < next.index)) {
      next = { index, length: opener.length, closer: openerCloser };
    }
  }
  return next;
}

function joinAfterComment(before: string, segment: string): string {
  return TRAILING_SPACE.test(before) || before === ""
    ? segment.replace(LEADING_SPACE, "")
    : segment;
}

function findFrontmatterEnd(lines: readonly string[]): number {
  if (!FRONTMATTER_FENCE.test(lines[0] ?? "")) return -1;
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
