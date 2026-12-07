/**
 * Classifies the lines of a script note into Fountain elements.
 *
 * This is the single source of truth for "what is this line?", shared by the
 * editor styling and (later) the PDF export. It is pure: no Obsidian, DOM, or
 * CodeMirror imports. See docs/DESIGN.md#fountain-support for the rules.
 */
import { findMarkdownOnlyLines } from "./markdownRegions";

export type LineKind =
  /** Frontmatter or fenced code: not part of the screenplay. */
  | "markdown"
  | "sceneHeading"
  /** Anything not (yet) recognized as a specific element. */
  | "other";

// Fountain lets elements be indented, but Markdown turns 4+ spaces into code,
// so at most three spaces of indent are accepted.
const MAX_ELEMENT_INDENT = /^ {0,3}(?=\S)/;

// INT, EXT, EST, INT./EXT, INT/EXT, EXT/INT, I/E, followed by "." or a space.
const SCENE_HEADING = /^(?:int\.?\/ext|ext\/int|int|ext|est|i\/e)[. ]/i;
// A single leading period followed by a letter or digit ("..." stays action).
const FORCED_SCENE_HEADING = /^\.[\p{L}\p{N}]/u;

export function classifyLines(lines: readonly string[]): LineKind[] {
  const markdownOnly = findMarkdownOnlyLines(lines);

  // Markdown-only regions are invisible to Fountain, so they separate
  // elements just like blank lines do. Out-of-range lines (before the first
  // or after the last) count as boundaries too.
  const isBoundary = (index: number): boolean =>
    index < 0 ||
    index >= lines.length ||
    markdownOnly[index] === true ||
    isBlank(lines[index] ?? "");

  return lines.map((line, i): LineKind => {
    if (markdownOnly[i]) return "markdown";
    if (isBoundary(i - 1) && isBoundary(i + 1) && isSceneHeadingText(line)) {
      return "sceneHeading";
    }
    return "other";
  });
}

/** Whether the line's text, ignoring its context, reads as a scene heading. */
export function isSceneHeadingText(line: string): boolean {
  const content = stripElementIndent(line);
  if (content === null) return false;
  return SCENE_HEADING.test(content) || FORCED_SCENE_HEADING.test(content);
}

/** Removes up to three leading spaces; null if the line is indented further. */
function stripElementIndent(line: string): string | null {
  const indent = MAX_ELEMENT_INDENT.exec(line);
  return indent ? line.slice(indent[0].length) : null;
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}
