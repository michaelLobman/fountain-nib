import type { HeaderDrop } from "./columnLayout";
import {
  DRAG_TILT,
  createElement,
  pixels,
  setStyle,
  translate,
} from "./domElements";

export class HeaderDragPreview {
  private readonly line: HTMLElement;
  private header: HTMLElement | null = null;
  private to: number | null = null;

  constructor(board: HTMLElement) {
    this.line = createElement(board.ownerDocument, "div", "fn-drop-line");
    this.line.hidden = true;
    board.append(this.line);
  }

  show(header: HTMLElement, { to, shift, line }: HeaderDrop): void {
    this.header = header;
    this.to = to;
    header.style.transform = `${translate(shift)} ${DRAG_TILT}`;
    this.line.hidden = line === null;
    if (!line) return;
    setStyle(this.line, "width", pixels(line.width));
    setStyle(this.line, "height", pixels(line.height));
    setStyle(this.line, "transform", translate(line));
  }

  finish(): number | null {
    const { to } = this;
    if (this.header) this.header.style.transform = "";
    this.header = null;
    this.to = null;
    this.line.hidden = true;
    return to;
  }
}
