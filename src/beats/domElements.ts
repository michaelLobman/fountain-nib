import type { Box, Point } from "./columnLayout";

const PLUS_PATH = "M10 4v12M4 10h12";
const PENCIL_PATH = "M4 16l.8-3.6L13.5 3.7l2.8 2.8-8.7 8.7zM11.6 5.6l2.8 2.8";
const TRASH_PATH =
  "M3 5h14M7.5 5V3h5v2M5 5l.8 12h8.4L15 5M8.4 8.5v5M11.6 8.5v5";
const ADD_BEFORE_PATH = "M12 4h5v12h-5zM5.5 7v6M2.5 10h6";
const ADD_AFTER_PATH = "M3 4h5v12H3zM14.5 7v6M11.5 10h6";
const MOVE_UP_PATH = "M10 16V4M5 9l5-5 5 5";
const MOVE_DOWN_PATH = "M10 4v12M5 11l5 5 5-5";
const SVG_NS = "http://www.w3.org/2000/svg";

export const DRAG_TILT = "rotate(1.5deg)";

export type DomElement = Element & HTMLOrSVGElement;

export function isDomElement(target: unknown): target is DomElement {
  return (
    typeof (target as Partial<Element> | null)?.closest === "function" &&
    "dataset" in (target as object)
  );
}

export function pixels(value: number): string {
  return `${String(value)}px`;
}

export function translate({ x, y }: Point): string {
  return `translate(${String(x)}px, ${String(y)}px)`;
}

export function setStyle(
  element: HTMLElement,
  property: "width" | "height" | "transform",
  value: string,
): void {
  if (element.style[property] !== value) element.style[property] = value;
}

export function placeBox(element: HTMLElement, box: Box): void {
  const { style } = element;
  style.left = pixels(box.x);
  style.top = pixels(box.y);
  style.width = pixels(box.width);
  style.height = pixels(box.height);
}

export function createElement(
  doc: Document,
  tag: string,
  className: string,
): HTMLElement {
  const created = doc.createElement(tag);
  created.className = className;
  return created;
}

export function createButton(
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

export function createPlusButton(
  doc: Document,
  className: string,
  label: string,
): HTMLButtonElement {
  const plus = createButton(doc, className, label);
  plus.tabIndex = 0;
  plus.append(createPlusIcon(doc));
  return plus;
}

export function createPlusIcon(doc: Document): SVGSVGElement {
  return createIcon(doc, 20, PLUS_PATH, 1.8);
}

export function createPencilButton(
  doc: Document,
  className: string,
  label: string,
): HTMLButtonElement {
  const pencil = createButton(doc, className, label);
  pencil.append(createIcon(doc, 20, PENCIL_PATH, 1.8));
  return pencil;
}

export function createTrashButton(
  doc: Document,
  className: string,
  label: string,
): HTMLButtonElement {
  const trash = createButton(doc, className, label);
  trash.append(createIcon(doc, 20, TRASH_PATH, 1.8));
  return trash;
}

export function createMoveCardsButton(
  doc: Document,
  className: string,
  direction: "up" | "down",
  label: string,
): HTMLButtonElement {
  const move = createButton(doc, className, label);
  const path = direction === "up" ? MOVE_UP_PATH : MOVE_DOWN_PATH;
  move.append(createIcon(doc, 20, path, 1.8));
  return move;
}

export function createAddBesideButton(
  doc: Document,
  className: string,
  side: "before" | "after",
  label: string,
): HTMLButtonElement {
  const add = createButton(doc, `${className}-${side}`, label);
  const path = side === "before" ? ADD_BEFORE_PATH : ADD_AFTER_PATH;
  add.append(createIcon(doc, 20, path, 1.8));
  return add;
}

export function createIcon(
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

export function onPress(button: HTMLElement, press: () => void): void {
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    press();
  });
}

// The toolbar appears under the pointer when a click selects the header, so
// the second click of a double-click would press one of its buttons.
export function ignoreRepeatClicks(toolbar: HTMLElement): void {
  toolbar.addEventListener(
    "click",
    (event) => {
      if (event.detail > 1) event.stopPropagation();
    },
    { capture: true },
  );
}
