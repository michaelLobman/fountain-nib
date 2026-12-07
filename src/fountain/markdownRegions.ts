/**
 * Separates a script note's Markdown from its screenplay text. Fountain must
 * ignore frontmatter, fenced code blocks, `%% %%` comments, and `#` headings
 * (see docs/DESIGN.md#markdown-adjustments).
 */

const FRONTMATTER_FENCE = /^---\s*$/;
// CommonMark fences: up to three spaces of indent, then 3+ backticks or tildes.
const CODE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
// ATX headings: up to three spaces of indent, 1–6 `#`, then a space or the end.
// `#tag` is a tag, not a heading.
const ATX_HEADING = /^ {0,3}#{1,6}(?:\s|$)/;
const COMMENT_DELIMITER = "%%";

interface OpenFence {
  readonly char: string;
  readonly length: number;
}

/**
 * Returns, for each line, its screenplay text, or null when the whole line is
 * Markdown (frontmatter, fenced code, a heading, or only a comment).
 *
 * Inline comments are replaced by spaces rather than removed, so offsets in
 * the returned text match offsets in the original line.
 */
export function extractFountainText(
  lines: readonly string[],
): (string | null)[] {
  const result: (string | null)[] = [];
  const frontmatterEnd = findFrontmatterEnd(lines);
  let openFence: OpenFence | null = null;
  let inComment = false;

  lines.forEach((line, i) => {
    if (i <= frontmatterEnd) {
      result.push(null);
      return;
    }
    if (openFence) {
      result.push(null);
      if (closesFence(line, openFence)) openFence = null;
      return;
    }
    if (!inComment) {
      const opened = parseFenceOpening(line);
      if (opened) {
        result.push(null);
        openFence = opened;
        return;
      }
    }
    const masked = maskComments(line, inComment);
    inComment = masked.endsInComment;
    result.push(toFountainText(line, masked.text));
  });
  return result;
}

/** Null for comment-only lines and headings; otherwise the masked text. */
function toFountainText(original: string, masked: string): string | null {
  const isCommentOnly = masked.trim() === "" && original.trim() !== "";
  if (isCommentOnly || ATX_HEADING.test(masked)) return null;
  return masked;
}

/**
 * Replaces `%% … %%` comment spans (delimiters included) with spaces.
 * `startsInComment` carries an unclosed comment over from earlier lines.
 */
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

/**
 * Index of the closing frontmatter fence, or -1 when the note has no
 * (closed) frontmatter. Frontmatter must start on the very first line.
 */
function findFrontmatterEnd(lines: readonly string[]): number {
  if (!FRONTMATTER_FENCE.test(lines[0] ?? "")) return -1;
  for (let i = 1; i < lines.length; i++) {
    if (FRONTMATTER_FENCE.test(lines[i] ?? "")) return i;
  }
  return -1;
}

function parseFenceOpening(line: string): OpenFence | null {
  const match = CODE_FENCE_OPEN.exec(line);
  const fence = match?.[1];
  if (!match || fence === undefined) return null;
  const char = fence.charAt(0);
  const infoString = line.slice(match[0].length);
  // A backtick fence's info string may not contain backticks (CommonMark).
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
