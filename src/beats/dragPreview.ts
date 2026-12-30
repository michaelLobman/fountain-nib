import { placeOf } from "./boardEntries";
import type { BoardColumn, BoardEntry } from "./boardEntries";
import type { BoardModel } from "./boardModel";
import { cardBox, placeAt } from "./columnLayout";
import type { BoardLayout, Place, Point } from "./columnLayout";
import { DRAG_TILT, createElement, pixels, translate } from "./domElements";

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

  start(id: string): void {
    this.order = this.model.entries;
    this.slot.dataset.fnCardColor = this.model.card(id)?.color;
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
    const box = cardBox(layout, this.place);
    this.slot.style.width = pixels(box.width);
    this.slot.style.height = pixels(box.height);
    this.slot.style.transform = translate(box);
  }

  finish(): readonly BoardEntry[] | null {
    const { order } = this;
    this.order = null;
    this.place = null;
    this.slot.hidden = true;
    return order;
  }
}
