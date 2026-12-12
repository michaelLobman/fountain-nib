import type { ClassifiedLine, LineKind } from "../fountain/classify";
import { toStyledRuns } from "../fountain/inlineText";
import { lineClasses } from "../fountain/lineClasses";

export interface SectionLines {
  readonly lineStart: number;
  readonly lineEnd: number;
}

const SCRIPT_TEXT_CLASS = "fn-script-text";
const SCRIPT_BLOCK_CLASS = "fn-script-block";
const BLANK_LINES_ABOVE_PROPERTY = "--fn-blank-lines-above";

const NON_SCRIPT_KINDS: ReadonlySet<LineKind> = new Set(["blank", "markdown"]);

export function sectionScriptLines(
  lines: readonly ClassifiedLine[],
  { lineStart, lineEnd }: SectionLines,
): ClassifiedLine[] {
  return lines
    .slice(lineStart, lineEnd + 1)
    .filter((line) => !NON_SCRIPT_KINDS.has(line.kind));
}

/**
 * The blank lines directly above a section's first written line. Reading
 * view drops blank lines, so the section is spaced by this count instead.
 */
export function blankLinesAbove(
  lines: readonly ClassifiedLine[],
  { lineStart, lineEnd }: SectionLines,
): number {
  let first = lineStart;
  while (first <= lineEnd && lines[first]?.kind === "blank") first++;
  let count = 0;
  for (let index = first - 1; lines[index]?.kind === "blank"; index--) count++;
  return count;
}

export function spaceScriptSection(
  section: HTMLElement,
  blankLines: number,
): void {
  section.classList.add(SCRIPT_BLOCK_CLASS);
  section.setCssProps({ [BLANK_LINES_ABOVE_PROPERTY]: String(blankLines) });
}

export function styleScriptSection(
  section: HTMLElement,
  lines: readonly ClassifiedLine[],
): void {
  if (lines.length === 0) return;
  preserveSpaces(section);
  layOutLines(section, lines);
  underlineEmphasis(section, lines.flatMap(emphasisSpans));
}

function preserveSpaces(section: HTMLElement): void {
  const paragraph = section.querySelector(
    ":scope > p, :scope > blockquote > p",
  );
  if (!paragraph) return;
  for (const text of textNodesIn(paragraph)) joinSourceLineEnds(text);
  paragraph.classList.add(SCRIPT_TEXT_CLASS);
}

function textNodesIn(element: Element): Text[] {
  const walker = element.ownerDocument.createTreeWalker(
    element,
    NodeFilter.SHOW_TEXT,
  );
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  return nodes;
}

function joinSourceLineEnds(text: Text): void {
  const followsBreak = text.previousSibling?.nodeName === "BR";
  const data = followsBreak ? text.data.replace(/^\n/, "") : text.data;
  text.data = data.replace(/\n/g, " ");
}

function layOutLines(
  section: HTMLElement,
  lines: readonly ClassifiedLine[],
): void {
  const [firstLine] = lines;
  if (firstLine === undefined) return;
  const isUniform = lines.every((line) => line.kind === firstLine.kind);

  const quote = section.querySelector(":scope > blockquote");
  if (quote) {
    if (isUniform) addLineClasses(quote, firstLine);
    return;
  }

  const paragraph = section.querySelector(":scope > p");
  if (!paragraph) return;
  if (isUniform) {
    addLineClasses(paragraph, firstLine);
    return;
  }

  const renderedLines = splitAtLineBreaks(paragraph);
  if (renderedLines.length !== lines.length) return;
  paragraph.empty();
  renderedLines.forEach((nodes, index) => {
    const element = paragraph.createSpan({ cls: "fn-line" });
    addLineClasses(element, lines[index] ?? firstLine);
    element.append(...nodes);
  });
}

interface EmphasisSpan {
  readonly text: string;
  readonly underline: boolean;
}

function emphasisSpans({ printText }: ClassifiedLine): EmphasisSpan[] {
  const spans: EmphasisSpan[] = [];
  let isInsideSpan = false;
  for (const { text: runText, style } of toStyledRuns(printText)) {
    if (!style.italic && !style.underline) {
      isInsideSpan = false;
      continue;
    }
    const last = spans.at(-1);
    if (isInsideSpan && last?.underline === style.underline) {
      spans[spans.length - 1] = { ...last, text: last.text + runText };
    } else {
      spans.push({ text: runText, underline: style.underline });
    }
    isInsideSpan = true;
  }
  return spans;
}

function underlineEmphasis(
  section: HTMLElement,
  spans: readonly EmphasisSpan[],
): void {
  let next = 0;
  for (const emphasis of Array.from(section.querySelectorAll("em"))) {
    const match = spans.findIndex(
      (span, index) => index >= next && span.text === emphasis.textContent,
    );
    if (match === -1) continue;
    if (spans[match]?.underline) emphasis.classList.add("fn-underline");
    next = match + 1;
  }
}

function splitAtLineBreaks(element: Element): Node[][] {
  const lines: Node[][] = [[]];
  for (const node of Array.from(element.childNodes)) {
    if (node.nodeName === "BR") lines.push([]);
    else lines[lines.length - 1]?.push(node);
  }
  return lines;
}

function addLineClasses(element: Element, line: ClassifiedLine): void {
  const classes = lineClasses(line.kind);
  if (classes.length > 0) element.classList.add(...classes);
}
