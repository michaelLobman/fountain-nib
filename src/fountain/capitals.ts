import { classifyScript, isAwaitingDialogue } from "./classify";
import type { ClassifiedLine, ClassifiedScript, LineKind } from "./classify";
import { INLINE_CODE } from "./emphasis";
import type { TextRange } from "./emphasis";
import { FOOTNOTE, LINK_DESTINATION, TAG, WIKI_LINK } from "./inlineText";

export type CapitalizedElement = "sceneHeading" | "transition" | "character";

export interface LineCapitalization {
  readonly index: number;
  readonly element: CapitalizedElement;
  readonly text: string;
}

const CAPITALIZED_ELEMENTS: ReadonlyMap<LineKind, CapitalizedElement> = new Map(
  [
    ["sceneHeading", "sceneHeading"],
    ["transition", "transition"],
    ["fadeIn", "transition"],
    ["character", "character"],
  ],
);

const ELEMENT_NAMES: Readonly<
  Record<CapitalizedElement, readonly [string, string]>
> = {
  sceneHeading: ["scene heading", "scene headings"],
  transition: ["transition", "transitions"],
  character: ["character name", "character names"],
};

const KEPT_AS_TYPED = [WIKI_LINK, LINK_DESTINATION, INLINE_CODE, FOOTNOTE, TAG];
const LOWERCASE_LETTER = /\p{Ll}/u;

export function capitalizedLine(
  script: ClassifiedScript,
  index: number,
  written: string,
): string | null {
  const line = script.lines[index];
  if (!line || !isWrittenInCapitals(script, index)) return null;
  const capitalized = capitalize(written, line);
  return capitalized === written ? null : capitalized;
}

export function capitalizeScript(
  lines: readonly string[],
): LineCapitalization[] {
  const script = classifyScript(lines);
  return lines.flatMap((written, index) => {
    const line = script.lines[index];
    const element = line && capitalizedElement(line);
    if (!line || !element) return [];
    const text = capitalize(written, line);
    return text === written ? [] : [{ index, element, text }];
  });
}

export function capitalizationSummary(
  capitalizations: readonly LineCapitalization[],
): string {
  if (capitalizations.length === 0) {
    return "Scene headings, transitions, and character names are already in capitals.";
  }
  return `Capitalized ${countedList(capitalizations)}. Undo to revert.`;
}

function countedList(capitalizations: readonly LineCapitalization[]): string {
  return Object.entries(ELEMENT_NAMES)
    .map(([element, [singular, plural]]) => {
      const count = capitalizations.filter(
        (capitalization) => capitalization.element === element,
      ).length;
      return count === 0
        ? null
        : `${String(count)} ${count === 1 ? singular : plural}`;
    })
    .filter((part) => part !== null)
    .join(", ");
}

function isWrittenInCapitals(script: ClassifiedScript, index: number): boolean {
  const line = script.lines[index];
  if (!line) return false;
  return (
    capitalizedElement(line) !== null ||
    (!isForcedName(line) && isAwaitingDialogue(script, index + 1))
  );
}

function capitalizedElement(line: ClassifiedLine): CapitalizedElement | null {
  if (isForcedName(line)) return null;
  return CAPITALIZED_ELEMENTS.get(line.kind) ?? null;
}

function isForcedName(line: ClassifiedLine): boolean {
  return line.text.trim().startsWith("@");
}

export function pendingCapitals(
  line: ClassifiedLine,
  written: string,
): TextRange[] {
  if (!capitalizedElement(line)) return [];
  return uppercasedRanges(written, line).filter(({ from, to }) =>
    LOWERCASE_LETTER.test(written.slice(from, to)),
  );
}

function capitalize(written: string, line: ClassifiedLine): string {
  let result = "";
  let position = 0;
  for (const { from, to } of uppercasedRanges(written, line)) {
    result += written.slice(position, from);
    result += written.slice(from, to).toUpperCase();
    position = to;
  }
  return result + written.slice(position);
}

function uppercasedRanges(written: string, line: ClassifiedLine): TextRange[] {
  const kept = keptAsTyped(written, line);
  const ranges: TextRange[] = [];
  let start: number | null = null;
  for (let i = 0; i <= written.length; i++) {
    const isUppercased = i < written.length && !kept[i];
    if (isUppercased && start === null) start = i;
    if (!isUppercased && start !== null) {
      ranges.push({ from: start, to: i });
      start = null;
    }
  }
  return ranges;
}

function keptAsTyped(
  written: string,
  { text, unprinted }: ClassifiedLine,
): boolean[] {
  const kept = Array.from(
    { length: written.length },
    (_, i) => text[i] !== written[i],
  );
  const ranges = [
    ...unprinted,
    ...KEPT_AS_TYPED.flatMap((pattern) => rangesOf(written, pattern)),
  ];
  for (const { from, to } of ranges) kept.fill(true, from, to);
  return kept;
}

function rangesOf(text: string, pattern: RegExp): TextRange[] {
  return [...text.matchAll(pattern)].map((match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}
