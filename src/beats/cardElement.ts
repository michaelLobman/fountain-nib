import { CARD_COLORS } from "./boardText";
import type { Card, CardColor } from "./boardText";
import { isDomElement } from "./domElements";

export interface CardElement {
  readonly root: HTMLElement;
  readonly title: HTMLInputElement;
  readonly description: HTMLTextAreaElement;
  readonly swatches: ReadonlyMap<CardColor, HTMLButtonElement>;
}

export const CARD_CLASS = "fn-card";
export const DELETE_CLASS = "fn-card-delete";
export const COLOR_BUTTON_CLASS = "fn-card-color";
export const PALETTE_CLASS = "fn-card-palette";
export const SWATCH_CLASS = "fn-card-swatch";
export const TITLE_CLASS = "fn-card-title";
const DESCRIPTION_CLASS = "fn-card-description";

const CONTROLS = [DELETE_CLASS, COLOR_BUTTON_CLASS, PALETTE_CLASS]
  .map((name) => `.${name}`)
  .join(", ");
const SVG_NS = "http://www.w3.org/2000/svg";
const TRASH_PATH =
  "M3 5h14M7.5 5V3h5v2M5 5l.8 12h8.4L15 5M8.4 8.5v5M11.6 8.5v5";
const PLUS_PATH = "M13 3v20M3 13h20";
const OVERFLOW_TOLERANCE = 2;

export function createCardElement(doc: Document, id: string): CardElement {
  const root = element(doc, "article", CARD_CLASS);
  root.tabIndex = 0;
  root.dataset.id = id;
  const title = textField(doc.createElement("input"), TITLE_CLASS, "Title");
  title.type = "text";
  const description = textField(
    doc.createElement("textarea"),
    DESCRIPTION_CLASS,
    "Description",
  );
  const colorButton = button(doc, COLOR_BUTTON_CLASS, "Card color");
  const palette = element(doc, "div", PALETTE_CLASS);
  palette.setAttribute("role", "group");
  palette.setAttribute("aria-label", "Card color");
  const swatches = new Map<CardColor, HTMLButtonElement>();
  CARD_COLORS.forEach((color, i) => {
    const swatch = button(doc, SWATCH_CLASS, capitalized(color));
    swatch.dataset.fnCardColor = color;
    swatch.title = `${capitalized(color)} (${String(i + 1)})`;
    palette.append(swatch);
    swatches.set(color, swatch);
  });
  const deleteButton = button(doc, DELETE_CLASS, "Delete card");
  deleteButton.append(icon(doc, 20, TRASH_PATH, 1.8));
  root.append(title, description, colorButton, palette, deleteButton);
  return { root, title, description, swatches };
}

export function isCardControl(target: EventTarget | null): boolean {
  return isDomElement(target) && target.closest(CONTROLS) !== null;
}

export function showCard(element: CardElement, card: Card): boolean {
  const textChanged =
    element.title.value !== card.title ||
    element.description.value !== card.description;
  if (element.title.value !== card.title) element.title.value = card.title;
  showFullTitle(element);
  if (element.description.value !== card.description) {
    element.description.value = card.description;
  }
  element.root.dataset.fnCardColor = card.color;
  for (const [color, swatch] of element.swatches) {
    swatch.setAttribute("aria-pressed", String(color === card.color));
  }
  return textChanged;
}

export function showFullTitle(element: CardElement): void {
  element.title.title = element.title.value;
}

export function fitCards(elements: readonly CardElement[]): void {
  const overflows = elements.map(
    ({ description }) =>
      description.scrollHeight > description.clientHeight + OVERFLOW_TOLERANCE,
  );
  elements.forEach(({ root }, i) => {
    root.classList.toggle("fn-card-overflows", overflows[i] ?? false);
  });
}

export function createAddButton(doc: Document): HTMLButtonElement {
  const add = button(doc, "fn-board-add", "New card");
  add.title = "New card (N)";
  add.tabIndex = 0;
  add.append(icon(doc, 26, PLUS_PATH, 3));
  return add;
}

function element(doc: Document, tag: string, className: string): HTMLElement {
  const created = doc.createElement(tag);
  created.className = className;
  return created;
}

function textField<Field extends HTMLInputElement | HTMLTextAreaElement>(
  field: Field,
  className: string,
  label: string,
): Field {
  field.className = className;
  field.placeholder = label;
  field.setAttribute("aria-label", label);
  field.tabIndex = -1;
  field.spellcheck = true;
  return field;
}

function button(
  doc: Document,
  className: string,
  label: string,
): HTMLButtonElement {
  const created = doc.createElement("button");
  created.type = "button";
  created.className = className;
  created.tabIndex = -1;
  created.setAttribute("aria-label", label);
  return created;
}

function icon(
  doc: Document,
  size: number,
  path: string,
  strokeWidth: number,
): SVGSVGElement {
  const svg = doc.createElementNS(SVG_NS, "svg");
  const box = String(size);
  svg.setAttribute("width", box);
  svg.setAttribute("height", box);
  svg.setAttribute("viewBox", `0 0 ${box} ${box}`);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", String(strokeWidth));
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const line = doc.createElementNS(SVG_NS, "path");
  line.setAttribute("d", path);
  svg.append(line);
  return svg;
}

function capitalized(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
