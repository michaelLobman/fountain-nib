import { HEADER_OVERHANG, columnIndexAt, columnLineX } from "./columnLayout";
import type { BoardLayout, Point } from "./columnLayout";
import { DRAG_TILT, createElement, pixels, translate } from "./domElements";

const LINE_WIDTH = 4;

export class ColumnDragPreview {
  private readonly line: HTMLElement;
  private header: HTMLElement | null = null;
  private to: number | null = null;

  constructor(board: HTMLElement) {
    this.line = createElement(board.ownerDocument, "div", "fn-column-line");
    this.line.style.width = pixels(LINE_WIDTH);
    this.line.hidden = true;
    board.append(this.line);
  }

  show(
    header: HTMLElement,
    from: number,
    headerTopLeft: Point,
    layout: BoardLayout,
    scrollTop: number,
  ): void {
    const left = headerTopLeft.x + HEADER_OVERHANG;
    this.header = header;
    this.to = columnIndexAt(layout, left);
    header.style.transform = `${translate({
      x: left - (layout.columns[from]?.x ?? 0),
      y: headerTopLeft.y - scrollTop,
    })} ${DRAG_TILT}`;
    this.line.hidden = this.to === from;
    this.line.style.height = pixels(layout.height);
    this.line.style.transform = translate({
      x: columnLineX(layout, from, this.to) - LINE_WIDTH / 2,
      y: 0,
    });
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
