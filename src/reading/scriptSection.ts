import type { ClassifiedLine, LineKind } from "../fountain/classify";
import { toStyledRuns } from "../fountain/inlineText";
import { lineClasses } from "../fountain/lineClasses";

export interface SectionLines {
  readonly lineStart: number;
  readonly lineEnd: number;
}

const SCRIPT_TEXT_CLASS = "fn-script-text";

const NON_SCRIPT_KINDS: ReadonlySet<LineKind> = new Set(["blank", "markdown"]);

export function sectionScriptLines(
  lines: readonly ClassifiedLine[],
  { lineStart, lineEnd }: SectionLines,
): ClassifiedLine[] {
  return lines
    .slice(lineStart, lineEnd + 1)
    .filter((line) => !NON_SCRIPT_KINDS.has(line.kind));
}

export function styleScriptSection(
  section: HTMLElement,
  lines: readonly ClassifiedLine[],
): void {
  if (lines.length === 0) return;
  preserveSpaces(section);
  layOutLines(
    section,
    lines.map((line) => line.kind),
  );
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

function layOutLines(section: HTMLElement, kinds: readonly LineKind[]): void {
  const [firstKind] = kinds;
  if (firstKind === undefined) return;
  const isUniform = kinds.every((kind) => kind === firstKind);

  const quote = section.querySelector(":scope > blockquote");
  if (quote) {
    if (isUniform) addLineClasses(quote, firstKind);
    return;
  }

  const paragraph = section.querySelector(":scope > p");
  if (!paragraph) return;
  if (isUniform) {
    addLineClasses(paragraph, firstKind);
    return;
  }

  const renderedLines = splitAtLineBreaks(paragraph);
  if (renderedLines.length !== kinds.length) return;
  paragraph.replaceChildren(
    ...renderedLines.map((nodes, index) =>
      lineElement(paragraph.ownerDocument, nodes, kinds[index] ?? firstKind),
    ),
  );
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

function lineElement(
  doc: Document,
  nodes: readonly Node[],
  kind: LineKind,
): HTMLElement {
  const line = doc.createElement("span");
  line.classList.add("fn-line");
  addLineClasses(line, kind);
  line.append(...nodes);
  return line;
}

function addLineClasses(element: Element, kind: LineKind): void {
  const classes = lineClasses(kind);
  if (classes.length > 0) element.classList.add(...classes);
}
