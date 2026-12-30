import { placeOf, withoutEntry } from "./boardEntries";
import type { BoardColumn, BoardEntry } from "./boardEntries";
import type { BoardModel } from "./boardModel";
import { cardBox, placeAt } from "./columnLayout";
import type { BoardLayout, Place, Point } from "./columnLayout";
import { DRAG_TILT, createElement, pixels, translate } from "./domElements";

export class DragPreview {
  private readonly slot: HTMLElement;
  private order: readonly BoardEntry[] | null = null;
  private over: Place | null = null;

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

  columnsWithout(id: string): BoardColumn[] {
    return this.model.columnsIn(withoutEntry(this.model.entries, id));
  }

  moveTo(id: string, point: Point, layoutWithout: BoardLayout): boolean {
    if (!this.order) return false;
    const to = placeAt(layoutWithout, point);
    const { over } = this;
    if (to.column === over?.column && to.index === over.index) return false;
    this.over = to;
    this.order = this.model.withCardMoved(id, to);
    return true;
  }

  show(id: string, root: HTMLElement, point: Point, layout: BoardLayout): void {
    root.style.transform = `${translate(point)} ${DRAG_TILT}`;
    const place = placeOf(this.columns(), id);
    if (!place) return;
    const box = cardBox(layout, place);
    this.slot.style.width = pixels(box.width);
    this.slot.style.height = pixels(box.height);
    this.slot.style.transform = translate(box);
  }

  finish(): readonly BoardEntry[] | null {
    const { order } = this;
    this.order = null;
    this.over = null;
    this.slot.hidden = true;
    return order;
  }
}
