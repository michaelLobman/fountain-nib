import type { AddColumnBox, Point } from "./columnLayout";

const PLUS_PATH = "M10 4v12M4 10h12";
const TRASH_PATH =
  "M3 5h14M7.5 5V3h5v2M5 5l.8 12h8.4L15 5M8.4 8.5v5M11.6 8.5v5";
const SVG_NS = "http://www.w3.org/2000/svg";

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

export function placeBox(element: HTMLElement, box: AddColumnBox): void {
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
  plus.append(createIcon(doc, 20, PLUS_PATH, 1.8));
  return plus;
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
