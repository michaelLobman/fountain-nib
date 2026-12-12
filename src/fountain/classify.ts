import type { TextRange } from "./emphasis";
import { scanFountainLines, scanPassage } from "./markdownRegions";
import type { ScanState, ScannedLines } from "./markdownRegions";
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
  readonly unprinted: readonly TextRange[];
}

type ScannedTexts = Pick<ScannedLines, "texts" | "unprinted">;

interface LineContext {
  readonly inDialogue: boolean;
  readonly followsBoundary: boolean;
  readonly precedesBoundary: boolean;
  readonly precedesElement: boolean;
  readonly characterNames: CharacterNames;
}

const ELEMENT_LINE = /^ {0,3}\S/;
const SCENE_HEADING = /^(?:int\.?\/ext|ext\/int|int|ext|i\/e)[. ]/i;
const ESTABLISHING_HEADING = /^EST[. ]/;
const FORCED_SCENE_HEADING = /^\.[\p{L}\p{N}]/u;
const FADE_IN = /^>?\s*fade in\b/i;
const BARE_FADE_IN = /^fade in\W*$/i;
const PAGE_BREAK = /^={3,}$/;
const UPPERCASE_LETTER = /\p{Lu}/u;
const LOWERCASE_LETTER = /\p{Ll}/u;
const SPACES = /\s+/g;
const SENTENCE_END = /[.!?…]$/;
/** One or more closed parentheticals, such as "(V.O.) (CONT'D)", and nothing after them. */
const EXTENSIONS_ONLY = /^(?:\([^()]*\)\s*)+$/;
const MAX_EARLY_NAME_WORDS = 3;
const KNOWN_TRANSITIONS: ReadonlySet<string> = new Set([
  "CUT TO:",
  "SMASH CUT TO:",
  "MATCH CUT TO:",
  "JUMP CUT TO:",
  "HARD CUT TO:",
  "TIME CUT TO:",
  "DISSOLVE TO:",
  "MATCH DISSOLVE TO:",
  "FADE TO:",
  "WIPE TO:",
  "BACK TO:",
]);
const THE_END = "THE END";
const ENDINGS: ReadonlySet<string> = new Set([
  "FADE OUT",
  "FADE TO BLACK",
  "CUT TO BLACK",
  THE_END,
]);
const FINAL_PERIOD = /\.$/;

const DIALOGUE_KINDS: ReadonlySet<LineKind> = new Set([
  "character",
  "dialogue",
  "parenthetical",
]);

export interface ClassifiedPassage {
  readonly lines: readonly ClassifiedLine[];
  readonly states: readonly ScanState[];
}

export type CharacterNames = ReadonlyMap<string, number>;

export interface ClassifiedScript extends ClassifiedPassage {
  readonly headEnd: number;
  readonly characterNames: CharacterNames;
}

const NO_NAMES: CharacterNames = new Map();

export function classifyLines(
  lines: readonly string[],
): readonly ClassifiedLine[] {
  return classifyScript(lines).lines;
}

export function classifyScript(lines: readonly string[]): ClassifiedScript {
  const scanned = scanFountainLines(lines);
  const texts = scanned.texts.map((line) => line?.text ?? null);
  const firstBlock = findFirstBlock(texts);
  const titlePage = findTitlePage(texts);
  const unnamed = classifyTexts(scanned, titlePage, NO_NAMES);
  const characterNames = countCharacterNames(unnamed);
  return {
    lines: hasLowercaseCandidate(unnamed, characterNames)
      ? classifyTexts(scanned, titlePage, characterNames)
      : unnamed,
    states: scanned.states,
    characterNames,
    headEnd:
      scanned.unclosedFrontmatter || !firstBlock ? lines.length : firstBlock.to,
  };
}

export function classifyPassage(
  lines: readonly string[],
  start: ScanState,
  characterNames: CharacterNames,
): ClassifiedPassage {
  const scanned = scanPassage(lines, start);
  return {
    lines: classifyTexts(scanned, null, characterNames),
    states: scanned.states,
  };
}

export function countCharacterNames(
  lines: readonly ClassifiedLine[],
): Map<string, number> {
  const counts = new Map<string, number>();
  for (const line of lines) {
    const name = learnedName(line);
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

function learnedName({ kind, text }: ClassifiedLine): string | null {
  if (kind !== "character") return null;
  const content = text.trim();
  if (!isCharacter(content, NO_NAMES)) return null;
  return characterName(content) || null;
}

function hasLowercaseCandidate(
  lines: readonly ClassifiedLine[],
  characterNames: CharacterNames,
): boolean {
  return lines.some(
    ({ kind, text }) =>
      kind === "action" && isKnownName(text.trim(), characterNames),
  );
}

export function isForcedCharacter({ kind, text }: ClassifiedLine): boolean {
  return kind === "character" && text.trim().startsWith("@");
}

export function isAwaitingDialogue(
  script: ClassifiedScript,
  index: number,
): boolean {
  const name = script.lines[index - 1];
  if (script.lines[index]?.kind !== "blank" || name?.kind !== "action") {
    return false;
  }
  const kind = classifyLine(name.text, {
    inDialogue: false,
    followsBoundary: !script.lines[index - 2]?.text.trim(),
    precedesBoundary: false,
    precedesElement: true,
    characterNames: script.characterNames,
  });
  return kind === "character" && looksLikeName(name.text.trim(), script);
}

function looksLikeName(content: string, script: ClassifiedScript): boolean {
  if (content.startsWith("@") || isKnownName(content, script.characterNames)) {
    return true;
  }
  return wordCount(nameBeforeExtension(content)) <= MAX_EARLY_NAME_WORDS;
}

function wordCount(text: string): number {
  return text.split(SPACES).filter(Boolean).length;
}

function classifyTexts(
  { texts: fountainLines, unprinted }: ScannedTexts,
  titlePage: LineRange | null,
  characterNames: CharacterNames,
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
      unprinted: unprinted[i] ?? [],
    };
    if (isTitlePage(i)) return { kind: "titlePage", ...lineTexts };
    const kind = classifyLine(text, {
      inDialogue,
      followsBoundary: isBoundary(i - 1),
      precedesBoundary: isBoundary(i + 1),
      precedesElement: isElement(i + 1),
      characterNames,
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
  if (isFadeIn(content, context.followsBoundary)) return "fadeIn";
  if (content.startsWith(">")) return "transition";

  const standsAlone = context.followsBoundary && context.precedesBoundary;
  if (standsAlone && isSceneHeading(content)) return "sceneHeading";
  if (standsAlone && isTransition(content)) return "transition";

  const startsDialogue = context.followsBoundary && context.precedesElement;
  if (startsDialogue && isCharacter(content, context.characterNames)) {
    return "character";
  }
  return "action";
}

function isSceneHeading(content: string): boolean {
  return (
    SCENE_HEADING.test(content) ||
    ESTABLISHING_HEADING.test(content) ||
    FORCED_SCENE_HEADING.test(content)
  );
}

function isFadeIn(content: string, followsBoundary: boolean): boolean {
  if (!FADE_IN.test(content)) return false;
  if (content.startsWith(">")) return true;
  return followsBoundary && (isAllCaps(content) || BARE_FADE_IN.test(content));
}

function isTransition(content: string): boolean {
  const normalized = normalizedTransition(content);
  return (
    (isAllCaps(content) && content.endsWith("TO:")) ||
    KNOWN_TRANSITIONS.has(normalized) ||
    ENDINGS.has(normalized.replace(FINAL_PERIOD, ""))
  );
}

export function isTheEnd(text: string): boolean {
  return (
    normalizedTransition(text.trim()).replace(FINAL_PERIOD, "") === THE_END
  );
}

function normalizedTransition(content: string): string {
  return content.replace(SPACES, " ").toUpperCase();
}

function isCharacter(content: string, characterNames: CharacterNames): boolean {
  if (content.startsWith("@")) return content.length > 1;
  if (isSceneHeading(content) || isTransition(content)) return false;
  return isNewName(content) || isKnownName(content, characterNames);
}

function isNewName(content: string): boolean {
  const name = nameBeforeExtension(content).trim();
  return isAllCaps(name) && !SENTENCE_END.test(name);
}

function isKnownName(content: string, characterNames: CharacterNames): boolean {
  return !content.startsWith("@") && characterNames.has(characterName(content));
}

function characterName(content: string): string {
  return nameBeforeExtension(content.replace(/^@/, "")).trim().toUpperCase();
}

function nameBeforeExtension(content: string): string {
  const extensionStart = content.indexOf("(");
  if (extensionStart === -1) return content;
  const extensions = content.slice(extensionStart);
  return EXTENSIONS_ONLY.test(extensions)
    ? content.slice(0, extensionStart)
    : content;
}

function isParenthetical(content: string): boolean {
  return content.startsWith("(") && content.endsWith(")");
}

function isAllCaps(text: string): boolean {
  return UPPERCASE_LETTER.test(text) && !LOWERCASE_LETTER.test(text);
}
