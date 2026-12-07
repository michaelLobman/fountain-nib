/**
 * Classifies the lines of a script note into Fountain elements.
 *
 * This is the single source of truth for "what is this line?", shared by the
 * editor styling and (later) the PDF export. It is pure: no Obsidian, DOM, or
 * CodeMirror imports. See docs/DESIGN.md#fountain-support for the rules.
 */
import { extractFountainText } from "./markdownRegions";

export type LineKind =
  /** Frontmatter, fenced code, a heading, or a comment-only line. */
  | "markdown"
  | "blank"
  | "sceneHeading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition"
  | "centered"
  | "pageBreak";

export interface ClassifiedLine {
  readonly kind: LineKind;
  /**
   * The line's screenplay text: the original line with inline `%% %%`
   * comments replaced by spaces (same length, same offsets). Empty for
   * Markdown lines.
   */
  readonly text: string;
}

// Fountain lets elements be indented, but Markdown turns 4+ spaces into code,
// so at most three spaces of indent are accepted.
const MAX_ELEMENT_INDENT = /^ {0,3}(?=\S)/;

// INT, EXT, EST, INT./EXT, INT/EXT, EXT/INT, I/E, followed by "." or a space.
const SCENE_HEADING = /^(?:int\.?\/ext|ext\/int|int|ext|est|i\/e)[. ]/i;
// A single leading period followed by a letter or digit ("..." stays action).
const FORCED_SCENE_HEADING = /^\.[\p{L}\p{N}]/u;
const PAGE_BREAK = /^={3,}$/;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;

/** Kinds after which the next non-blank line continues the dialogue. */
const DIALOGUE_KINDS: ReadonlySet<LineKind> = new Set([
  "character",
  "dialogue",
  "parenthetical",
]);

const FORCED_ACTION = "!";
const FORCED_CHARACTER = "@";
const FORCED_TRANSITION = ">";
const CENTERED_END = "<";
const TRANSITION_SUFFIX = "TO:";

export function classifyLines(lines: readonly string[]): ClassifiedLine[] {
  const texts = extractFountainText(lines);

  // Markdown lines are invisible to Fountain, so they separate elements just
  // like blank lines do. Out-of-range lines (before the first or after the
  // last) count as boundaries too.
  const isBoundary = (index: number): boolean => {
    if (index < 0 || index >= texts.length) return true;
    const text = texts[index];
    return text === null || text === undefined || isBlank(text);
  };

  const result: ClassifiedLine[] = [];
  let inDialogue = false;
  texts.forEach((text, i) => {
    const kind = classifyLine(text, {
      inDialogue,
      followsBoundary: isBoundary(i - 1),
      precedesBoundary: isBoundary(i + 1),
    });
    inDialogue = DIALOGUE_KINDS.has(kind);
    result.push({ kind, text: text ?? "" });
  });
  return result;
}

interface LineContext {
  /** The line directly follows a character, dialogue, or parenthetical line. */
  readonly inDialogue: boolean;
  readonly followsBoundary: boolean;
  readonly precedesBoundary: boolean;
}

/** Classifies one line. Checks run in priority order. */
function classifyLine(text: string | null, context: LineContext): LineKind {
  if (text === null) return "markdown";
  if (isBlank(text)) return "blank";
  const content = stripElementIndent(text)?.trimEnd();
  if (content === undefined) return "action";

  if (context.inDialogue) {
    return isParentheticalText(content) ? "parenthetical" : "dialogue";
  }
  if (content.startsWith(FORCED_ACTION)) return "action";
  if (PAGE_BREAK.test(content)) return "pageBreak";
  if (content.startsWith(FORCED_TRANSITION)) {
    return content.endsWith(CENTERED_END) ? "centered" : "transition";
  }

  const standsAlone = context.followsBoundary && context.precedesBoundary;
  if (standsAlone && isSceneHeadingText(content)) return "sceneHeading";
  if (standsAlone && isTransitionText(content)) return "transition";

  const startsDialogue = context.followsBoundary && !context.precedesBoundary;
  if (startsDialogue && isCharacterText(content)) return "character";
  return "action";
}

/** Whether the line's text, ignoring its context, reads as a scene heading. */
export function isSceneHeadingText(line: string): boolean {
  const content = stripElementIndent(line);
  if (content === null) return false;
  return SCENE_HEADING.test(content) || FORCED_SCENE_HEADING.test(content);
}

/** An all-caps line ending in `TO:`, e.g. `CUT TO:`. */
function isTransitionText(content: string): boolean {
  return content.endsWith(TRANSITION_SUFFIX) && isAllCaps(content);
}

/**
 * `@Name` (forced), or an all-caps name. Only the part before an extension
 * such as `(V.O.)` or `(cont'd)` has to be in capitals.
 */
function isCharacterText(content: string): boolean {
  if (content.startsWith(FORCED_CHARACTER)) {
    return content.length > FORCED_CHARACTER.length;
  }
  const extensionStart = content.indexOf("(");
  const name =
    extensionStart === -1 ? content : content.slice(0, extensionStart);
  return isAllCaps(name);
}

function isParentheticalText(content: string): boolean {
  return content.startsWith("(") && content.endsWith(")");
}

/** Has at least one capital letter and no lowercase letters. */
function isAllCaps(text: string): boolean {
  return UPPERCASE_LETTER.test(text) && !LOWERCASE_LETTER.test(text);
}

/** Removes up to three leading spaces; null if the line is indented further. */
function stripElementIndent(line: string): string | null {
  const indent = MAX_ELEMENT_INDENT.exec(line);
  return indent ? line.slice(indent[0].length) : null;
}

function isBlank(line: string): boolean {
  return line.trim() === "";
}
