import { placeOf } from "./boardEntries";
import type { BoardColumn, BoardEntry } from "./boardEntries";
import type { BoardModel } from "./boardModel";
import { cardPosition, placeAt } from "./columnLayout";
import type { BoardLayout, Place, Point } from "./columnLayout";
import { createElement, pixels, translate } from "./domElements";

const DRAG_TILT = "rotate(1.5deg)";

export class DragPreview {
  private readonly slot: HTMLElement;
  private order: readonly BoardEntry[] | null = null;
  private place: Place | null = null;

  constructor(
    board: HTMLElement,
    private readonly model: BoardModel,
  ) {
    this.slot = createElement(board.ownerDocument, "div", "fn-board-slot");
    this.slot.hidden = true;
    board.append(this.slot);
  }

  columns(): BoardColumn[] {
    return this.model.columnsIn(this.order ?? this.model.entries);
  }

  start(): void {
    this.order = this.model.entries;
    this.slot.hidden = false;
  }

  moveTo(id: string, point: Point, layout: BoardLayout): boolean {
    const from = placeOf(this.columns(), id);
    if (!this.order || !from) return false;
    const to = placeAt(layout, point, from, this.model.columns().length);
    this.place = to;
    if (to.column === from.column && to.index === from.index) return false;
    this.order = this.model.withCardAt(id, to);
    return true;
  }

  show(root: HTMLElement, point: Point, layout: BoardLayout): void {
    root.style.transform = `${translate(point)} ${DRAG_TILT}`;
    if (!this.place) return;
    this.slot.style.width = pixels(layout.cardWidth);
    this.slot.style.height = pixels(layout.cardHeight);
    this.slot.style.transform = translate(cardPosition(layout, this.place));
  }

  finish(): readonly BoardEntry[] | null {
    const { order } = this;
    this.order = null;
    this.place = null;
    this.slot.hidden = true;
    return order;
  }
}
