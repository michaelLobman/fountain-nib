/**
 * Finds lines that belong to Markdown constructs Fountain must ignore:
 * frontmatter at the top of the note and fenced code blocks.
 */

const FRONTMATTER_FENCE = /^---\s*$/;
// CommonMark fences: up to three spaces of indent, then 3+ backticks or tildes.
const CODE_FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;

interface OpenFence {
  readonly char: string;
  readonly length: number;
}

/**
 * Returns, for each line, whether it is Markdown-only (frontmatter or fenced
 * code, including the fence lines themselves).
 */
export function findMarkdownOnlyLines(lines: readonly string[]): boolean[] {
  const markdownOnly = lines.map(() => false);
  const frontmatterEnd = findFrontmatterEnd(lines);
  for (let i = 0; i <= frontmatterEnd; i++) markdownOnly[i] = true;

  let openFence: OpenFence | null = null;
  for (let i = frontmatterEnd + 1; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (openFence) {
      markdownOnly[i] = true;
      if (closesFence(line, openFence)) openFence = null;
      continue;
    }
    const opened = parseFenceOpening(line);
    if (opened) {
      markdownOnly[i] = true;
      openFence = opened;
    }
  }
  return markdownOnly;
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
