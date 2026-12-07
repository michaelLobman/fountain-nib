const FRONTMATTER_FENCE = /^---\s*$/;
const CODE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const ATX_HEADING = /^ {0,3}#{1,6}(?:\s|$)/;
const SETEXT_UNDERLINE = /^ {0,3}(?:=+|-+)\s*$/;
const THEMATIC_BREAK = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const BLOCKQUOTE = /^ {0,3}>/;
const COMMENT_DELIMITER = "%%";

interface OpenFence {
  readonly char: string;
  readonly length: number;
}

export function extractFountainText(
  lines: readonly string[],
): (string | null)[] {
  const texts = maskBlocksAndComments(lines);
  removeSetextHeadingsAndRules(texts);
  return texts;
}

function maskBlocksAndComments(lines: readonly string[]): (string | null)[] {
  const frontmatterEnd = findFrontmatterEnd(lines);
  let openFence: OpenFence | null = null;
  let inComment = false;

  return lines.map((line, i) => {
    if (i <= frontmatterEnd) return null;
    if (openFence) {
      if (closesFence(line, openFence)) openFence = null;
      return null;
    }
    if (!inComment) {
      openFence = parseFenceOpening(line);
      if (openFence) return null;
    }
    const masked = maskComments(line, inComment);
    inComment = masked.endsInComment;
    return toFountainText(line, masked.text);
  });
}

function removeSetextHeadingsAndRules(texts: (string | null)[]): void {
  texts.forEach((text, i) => {
    if (text === null) return;
    if (SETEXT_UNDERLINE.test(text) && isParagraphText(texts[i - 1])) {
      for (let j = i - 1; isParagraphText(texts[j]); j--) texts[j] = null;
      texts[i] = null;
    } else if (THEMATIC_BREAK.test(text)) {
      texts[i] = null;
    }
  });
}

function isParagraphText(text: string | null | undefined): boolean {
  return !!text?.trim() && !BLOCKQUOTE.test(text);
}

function toFountainText(original: string, masked: string): string | null {
  const isCommentOnly = masked.trim() === "" && original.trim() !== "";
  if (isCommentOnly || ATX_HEADING.test(masked)) return null;
  return masked;
}

function maskComments(
  line: string,
  startsInComment: boolean,
): { text: string; endsInComment: boolean } {
  let text = "";
  let inComment = startsInComment;
  let position = 0;
  while (position < line.length) {
    const delimiter = line.indexOf(COMMENT_DELIMITER, position);
    const segmentEnd = delimiter === -1 ? line.length : delimiter;
    const segment = line.slice(position, segmentEnd);
    text += inComment ? " ".repeat(segment.length) : segment;
    if (delimiter === -1) break;
    text += " ".repeat(COMMENT_DELIMITER.length);
    inComment = !inComment;
    position = delimiter + COMMENT_DELIMITER.length;
  }
  return { text, endsInComment: inComment };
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
