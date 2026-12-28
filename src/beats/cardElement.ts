import { CARD_COLORS } from "./boardText";
import type { Card, CardColor } from "./boardText";
import { isDomElement } from "./domElements";

export type Side = "front" | "back";

export interface CardElement {
  readonly root: HTMLElement;
  readonly title: HTMLTextAreaElement;
  readonly description: HTMLTextAreaElement;
  readonly frontTitle: HTMLElement;
  readonly editButton: HTMLButtonElement;
  readonly swatches: ReadonlyMap<CardColor, HTMLButtonElement>;
}

export const CARD_CLASS = "fn-card";
export const TITLE_CLASS = "fn-card-title";
export const TOOLBAR_CLASS = "fn-card-toolbar";
export const EDIT_CLASS = "fn-card-edit";
export const COLOR_BUTTON_CLASS = "fn-card-color";
export const FLIP_CLASS = "fn-card-flip";
export const DELETE_CLASS = "fn-card-delete";
export const SWATCH_CLASS = "fn-card-swatch";
const DESCRIPTION_CLASS = "fn-card-description";
const HAS_DESCRIPTION_CLASS = "fn-card-has-description";

const SVG_NS = "http://www.w3.org/2000/svg";
const TRASH_PATH =
  "M3 5h14M7.5 5V3h5v2M5 5l.8 12h8.4L15 5M8.4 8.5v5M11.6 8.5v5";
const PENCIL_PATH = "M4 16l.8-3.6L13.5 3.7l2.8 2.8-8.7 8.7zM11.6 5.6l2.8 2.8";
const FLIP_PATH = "M3 7h13l-3.5-3.5M17 13H4l3.5 3.5";
const LINES_PATH = "M3 4.5h10M3 8h10M3 11.5h6";
const PLUS_PATH = "M13 3v20M3 13h20";
const OVERFLOW_TOLERANCE = 2;

export function createCardElement(doc: Document, id: string): CardElement {
  const root = element(doc, "article", CARD_CLASS);
  root.tabIndex = 0;
  root.dataset.id = id;
  root.dataset.fnCardSide = "front";
  const title = textField(doc, TITLE_CLASS, "Title");
  const frontTitle = element(doc, "span", "fn-card-front-title");
  frontTitle.dataset.placeholder = "Title";
  const front = element(doc, "div", "fn-card-face fn-card-front");
  const descriptionIcon = icon(doc, 16, LINES_PATH, 1.6);
  descriptionIcon.classList.add("fn-card-description-icon");
  front.append(frontTitle, title, descriptionIcon);
  const description = textField(doc, DESCRIPTION_CLASS, "Description");
  const back = element(doc, "div", "fn-card-face fn-card-back");
  back.append(description);
  const { toolbar, editButton, swatches } = createToolbar(doc);
  root.append(front, back, toolbar);
  return { root, title, description, frontTitle, editButton, swatches };
}

function createToolbar(doc: Document): {
  toolbar: HTMLElement;
  editButton: HTMLButtonElement;
  swatches: Map<CardColor, HTMLButtonElement>;
} {
  const toolbar = element(doc, "div", TOOLBAR_CLASS);
  const editButton = button(doc, EDIT_CLASS, "Edit card");
  editButton.title = "Edit card (Enter)";
  editButton.append(icon(doc, 20, PENCIL_PATH, 1.8));
  const colorButton = button(doc, COLOR_BUTTON_CLASS, "Card color");
  const flip = button(doc, FLIP_CLASS, "Flip card");
  flip.title = "Flip card (F)";
  flip.append(icon(doc, 20, FLIP_PATH, 1.8));
  const deleteButton = button(doc, DELETE_CLASS, "Delete card");
  deleteButton.append(icon(doc, 20, TRASH_PATH, 1.8));
  const palette = element(doc, "div", "fn-card-palette");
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
  toolbar.append(editButton, colorButton, flip, deleteButton, palette);
  return { toolbar, editButton, swatches };
}

export function isCardControl(target: EventTarget | null): boolean {
  return isDomElement(target) && target.closest(`.${TOOLBAR_CLASS}`) !== null;
}

export function showCard(element: CardElement, card: Card): boolean {
  const titleChanged = element.title.value !== card.title;
  const descriptionChanged = element.description.value !== card.description;
  if (titleChanged) {
    element.title.value = card.title;
    showTitleText(element);
  }
  if (descriptionChanged) {
    element.description.value = card.description;
    showHasDescription(element);
  }
  element.root.dataset.fnCardColor = card.color;
  for (const [color, swatch] of element.swatches) {
    swatch.setAttribute("aria-pressed", String(color === card.color));
  }
  return titleChanged || descriptionChanged;
}

export function showTitleText(element: CardElement): void {
  const { value } = element.title;
  element.frontTitle.textContent = value;
  element.frontTitle.title = value;
}

export function showHasDescription(element: CardElement): void {
  element.root.classList.toggle(
    HAS_DESCRIPTION_CLASS,
    element.description.value.trim() !== "",
  );
}

export function showSide(element: CardElement, side: Side): void {
  if (element.root.dataset.fnCardSide !== side) {
    element.root.dataset.fnCardSide = side;
  }
}

export function fitTitleField(field: HTMLTextAreaElement): void {
  fitToText([field]);
}

export function fitCards(elements: readonly CardElement[]): void {
  fitToText(elements.map(({ description }) => description));
  const overflows = elements.map(
    ({ description }) =>
      description.scrollHeight > description.clientHeight + OVERFLOW_TOLERANCE,
  );
  elements.forEach(({ root }, i) => {
    root.classList.toggle("fn-card-overflows", overflows[i] ?? false);
  });
}

function fitToText(fields: readonly HTMLTextAreaElement[]): void {
  for (const field of fields) field.style.height = "auto";
  const heights = fields.map((field) => field.scrollHeight);
  fields.forEach((field, i) => {
    field.style.height = `${String(heights[i] ?? 0)}px`;
  });
}

export function createAddButton(doc: Document): HTMLButtonElement {
  const add = boardButton(doc, "fn-board-add", "New card", "New card (N)");
  add.append(icon(doc, 26, PLUS_PATH, 3));
  return add;
}

export function createFlipAllButton(doc: Document): HTMLButtonElement {
  const flipAll = boardButton(
    doc,
    "fn-board-flip-all",
    "Flip all cards",
    "Flip all cards (Shift+F)",
  );
  flipAll.append(icon(doc, 20, FLIP_PATH, 2));
  return flipAll;
}

function boardButton(
  doc: Document,
  className: string,
  label: string,
  tooltip: string,
): HTMLButtonElement {
  const created = button(doc, className, label);
  created.title = tooltip;
  created.tabIndex = 0;
  return created;
}

function element(doc: Document, tag: string, className: string): HTMLElement {
  const created = doc.createElement(tag);
  created.className = className;
  return created;
}

function textField(
  doc: Document,
  className: string,
  label: string,
): HTMLTextAreaElement {
  const field = doc.createElement("textarea");
  field.className = className;
  field.placeholder = label;
  field.rows = 1;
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
