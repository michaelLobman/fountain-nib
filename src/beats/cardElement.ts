import { CARD_COLORS, isGap } from "./boardText";
import type { Card, CardColor } from "./boardText";
import {
  createButton,
  createElement,
  createMoveCardsButton,
  createIcon,
  createPencilButton,
  createPlusButton,
  createPlusIcon,
  createTrashButton,
  isDomElement,
} from "./domElements";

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
export const ADD_CARD_CLASS = "fn-card-add-card";
export const MOVE_DOWN_CLASS = "fn-card-move-down";
export const MOVE_UP_CLASS = "fn-card-move-up";
const CLOSE_SPOT_CLASS = "fn-card-close-spot";
const MOVE_UP_LABEL = "Move cards up (Delete)";
export const DELETE_CLASS = "fn-card-delete";
export const SWATCH_CLASS = "fn-card-swatch";
const DESCRIPTION_CLASS = "fn-card-description";
const HAS_DESCRIPTION_CLASS = "fn-card-has-description";

const FLIP_PATH = "M3 7h13l-3.5-3.5M17 13H4l3.5 3.5";
const LINES_PATH = "M3 4.5h10M3 8h10M3 11.5h6";
const PLUS_PATH = "M13 3v20M3 13h20";
const OVERFLOW_TOLERANCE = 2;
const TITLE_PLACEHOLDER = "Add title";
const DESCRIPTION_PLACEHOLDER = "Add description";
const UNTITLED_CARD = "Untitled card";
const EMPTY_SPOT_LABEL = "Empty spot";

export function createCardElement(doc: Document, id: string): CardElement {
  const root = createElement(doc, "article", CARD_CLASS);
  root.tabIndex = 0;
  root.dataset.id = id;
  root.setAttribute("aria-label", UNTITLED_CARD);
  root.dataset.fnCardSide = "front";
  const title = textField(doc, TITLE_CLASS, "Title", TITLE_PLACEHOLDER);
  const frontTitle = createElement(doc, "span", "fn-card-front-title");
  frontTitle.dataset.placeholder = TITLE_PLACEHOLDER;
  const front = createElement(doc, "div", "fn-card-face fn-card-front");
  const descriptionIcon = createIcon(doc, 16, LINES_PATH, 1.6);
  descriptionIcon.classList.add("fn-card-description-icon");
  front.append(frontTitle, title, descriptionIcon);
  const description = textField(
    doc,
    DESCRIPTION_CLASS,
    "Description",
    DESCRIPTION_PLACEHOLDER,
  );
  const back = createElement(doc, "div", "fn-card-face fn-card-back");
  back.append(description);
  const { toolbar, editButton, swatches } = createToolbar(doc);
  const spotPlus = createPlusIcon(doc);
  spotPlus.classList.add("fn-card-spot-plus");
  const closeSpot = createMoveCardsButton(
    doc,
    `${MOVE_UP_CLASS} ${CLOSE_SPOT_CLASS}`,
    "up",
    MOVE_UP_LABEL,
  );
  root.append(front, back, toolbar, spotPlus, closeSpot);
  return { root, title, description, frontTitle, editButton, swatches };
}

function createToolbar(doc: Document): {
  toolbar: HTMLElement;
  editButton: HTMLButtonElement;
  swatches: Map<CardColor, HTMLButtonElement>;
} {
  const toolbar = createElement(doc, "div", TOOLBAR_CLASS);
  const editButton = createPencilButton(doc, EDIT_CLASS, "Edit card (Enter)");
  const colorButton = createButton(doc, COLOR_BUTTON_CLASS, "Card color");
  const flip = createButton(doc, FLIP_CLASS, "Flip card (F)");
  flip.append(createIcon(doc, 20, FLIP_PATH, 1.8));
  const addCard = createPlusButton(doc, ADD_CARD_CLASS, "Add card below (N)");
  addCard.tabIndex = -1;
  const moveDown = createMoveCardsButton(
    doc,
    MOVE_DOWN_CLASS,
    "down",
    "Move cards down (G)",
  );
  const moveUp = createMoveCardsButton(
    doc,
    MOVE_UP_CLASS,
    "up",
    "Move cards up",
  );
  const deleteButton = createTrashButton(doc, DELETE_CLASS, "Delete card");
  const palette = createElement(doc, "div", "fn-card-palette");
  palette.setAttribute("role", "group");
  palette.setAttribute("aria-label", "Card color");
  const swatches = new Map<CardColor, HTMLButtonElement>();
  CARD_COLORS.forEach((color, i) => {
    const swatch = createButton(
      doc,
      SWATCH_CLASS,
      `${capitalized(color)} (${String(i + 1)})`,
    );
    swatch.dataset.fnCardColor = color;
    palette.append(swatch);
    swatches.set(color, swatch);
  });
  toolbar.append(
    editButton,
    colorButton,
    flip,
    addCard,
    moveDown,
    moveUp,
    deleteButton,
    palette,
  );
  return { toolbar, editButton, swatches };
}

export function isCardControl(target: EventTarget | null): boolean {
  return (
    isDomElement(target) &&
    target.closest(`.${TOOLBAR_CLASS}, .${CLOSE_SPOT_CLASS}`) !== null
  );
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
  const { dataset } = element.root;
  const fillChanged = dataset.fnCardColor !== card.color;
  dataset.fnCardColor = card.color;
  if (isGap(card)) element.root.setAttribute("aria-label", EMPTY_SPOT_LABEL);
  else if (fillChanged) showTitleText(element);
  for (const [color, swatch] of element.swatches) {
    swatch.setAttribute("aria-pressed", String(color === card.color));
  }
  return titleChanged || descriptionChanged || fillChanged;
}

export function showTitleText(element: CardElement): void {
  const { value } = element.title;
  element.frontTitle.textContent = value;
  element.root.setAttribute("aria-label", value.trim() || UNTITLED_CARD);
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
  const add = boardButton(doc, "fn-board-add", "New card (N)");
  add.append(createIcon(doc, 26, PLUS_PATH, 3));
  return add;
}

export function createFlipAllButton(doc: Document): HTMLButtonElement {
  const flipAll = boardButton(
    doc,
    "fn-board-flip-all",
    "Flip all cards (Shift+F)",
  );
  flipAll.append(createIcon(doc, 20, FLIP_PATH, 2));
  return flipAll;
}

function boardButton(
  doc: Document,
  className: string,
  label: string,
): HTMLButtonElement {
  const created = createButton(doc, className, label);
  created.tabIndex = 0;
  return created;
}

function textField(
  doc: Document,
  className: string,
  label: string,
  placeholder: string,
): HTMLTextAreaElement {
  const field = doc.createElement("textarea");
  field.className = className;
  field.placeholder = placeholder;
  field.rows = 1;
  field.setAttribute("aria-label", label);
  field.tabIndex = -1;
  field.spellcheck = true;
  return field;
}

function capitalized(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}
