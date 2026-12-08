import { scanFountainLines, scanPassage } from "./markdownRegions";
import type { FountainText, ScanState } from "./markdownRegions";
import { findFirstBlock, findTitlePage } from "./titlePage";
import type { LineRange } from "./titlePage";

export type LineKind =
  | "markdown"
  | "blank"
  | "titlePage"
  | "sceneHeading"
  | "action"
  | "character"
  | "dialogue"
  | "parenthetical"
  | "transition"
  | "fadeIn"
  | "centered"
  | "pageBreak";

export interface ClassifiedLine {
  readonly kind: LineKind;
  readonly text: string;
  readonly printText: string;
}

interface LineContext {
  readonly inDialogue: boolean;
  readonly followsBoundary: boolean;
  readonly precedesBoundary: boolean;
  readonly precedesElement: boolean;
}

const ELEMENT_LINE = /^ {0,3}\S/;
const SCENE_HEADING = /^(?:int\.?\/ext|ext\/int|int|ext|est|i\/e)[. ]/i;
const FORCED_SCENE_HEADING = /^\.[\p{L}\p{N}]/u;
const FADE_IN = /^>?\s*fade in\b/i;
const PAGE_BREAK = /^={3,}$/;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;

const DIALOGUE_KINDS: ReadonlySet<LineKind> = new Set([
  "character",
  "dialogue",
  "parenthetical",
]);

export interface ClassifiedPassage {
  readonly lines: readonly ClassifiedLine[];
  /** What is still open (code block, comment) at the end of each line. */
  readonly states: readonly ScanState[];
}

export interface ClassifiedScript extends ClassifiedPassage {
  /**
   * An edit at or before this line can change the frontmatter or the title
   * page, so the whole script must be classified again.
   */
  readonly headEnd: number;
}

export function classifyLines(
  lines: readonly string[],
): readonly ClassifiedLine[] {
  return classifyScript(lines).lines;
}

export function classifyScript(lines: readonly string[]): ClassifiedScript {
  const scanned = scanFountainLines(lines);
  const texts = scanned.texts.map((line) => line?.text ?? null);
  const firstBlock = findFirstBlock(texts);
  return {
    lines: classifyTexts(scanned.texts, findTitlePage(texts)),
    states: scanned.states,
    headEnd:
      scanned.unclosedFrontmatter || !firstBlock ? lines.length : firstBlock.to,
  };
}

/**
 * Classifies lines from the body of a script (after its title page), given
 * what was open at the end of the line before them. The first line must be
 * blank, so nothing earlier can change how these lines read.
 */
export function classifyPassage(
  lines: readonly string[],
  start: ScanState,
): ClassifiedPassage {
  const scanned = scanPassage(lines, start);
  return {
    lines: classifyTexts(scanned.texts, null),
    states: scanned.states,
  };
}

function classifyTexts(
  fountainLines: readonly (FountainText | null)[],
  titlePage: LineRange | null,
): ClassifiedLine[] {
  const texts = fountainLines.map((line) => line?.text ?? null);
  const isTitlePage = (index: number): boolean =>
    !!titlePage && index >= titlePage.from && index < titlePage.to;
  const isBoundary = (index: number): boolean => !texts[index]?.trim();
  const isElement = (index: number): boolean =>
    ELEMENT_LINE.test(texts[index] ?? "");

  let inDialogue = false;
  return texts.map((text, i) => {
    const lineTexts = {
      text: text ?? "",
      printText: fountainLines[i]?.printText ?? "",
    };
    if (isTitlePage(i)) return { kind: "titlePage", ...lineTexts };
    const kind = classifyLine(text, {
      inDialogue,
      followsBoundary: isBoundary(i - 1),
      precedesBoundary: isBoundary(i + 1),
      precedesElement: isElement(i + 1),
    });
    inDialogue = DIALOGUE_KINDS.has(kind);
    return { kind, ...lineTexts };
  });
}

function classifyLine(text: string | null, context: LineContext): LineKind {
  if (text === null) return "markdown";
  if (!text.trim()) return "blank";
  if (!ELEMENT_LINE.test(text)) return "action";

  const content = text.trim();
  if (context.inDialogue) {
    return isParenthetical(content) ? "parenthetical" : "dialogue";
  }
  if (content.startsWith("!")) return "action";
  if (PAGE_BREAK.test(content)) return "pageBreak";
  if (content.startsWith(">") && content.endsWith("<")) return "centered";
  if (FADE_IN.test(content)) return "fadeIn";
  if (content.startsWith(">")) return "transition";

  const standsAlone = context.followsBoundary && context.precedesBoundary;
  if (standsAlone && isSceneHeading(content)) return "sceneHeading";
  if (standsAlone && isTransition(content)) return "transition";

  const startsDialogue = context.followsBoundary && context.precedesElement;
  if (startsDialogue && isCharacter(content)) return "character";
  return "action";
}

function isSceneHeading(content: string): boolean {
  return SCENE_HEADING.test(content) || FORCED_SCENE_HEADING.test(content);
}

function isTransition(content: string): boolean {
  return content.endsWith("TO:") && isAllCaps(content);
}

function isCharacter(content: string): boolean {
  if (content.startsWith("@")) return content.length > 1;
  const extensionStart = content.indexOf("(");
  const name =
    extensionStart === -1 ? content : content.slice(0, extensionStart);
  return isAllCaps(name);
}

function isParenthetical(content: string): boolean {
  return content.startsWith("(") && content.endsWith(")");
}

function isAllCaps(text: string): boolean {
  return UPPERCASE_LETTER.test(text) && !LOWERCASE_LETTER.test(text);
}
