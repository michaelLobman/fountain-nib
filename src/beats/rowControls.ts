import { rowTop } from "./columnLayout";
import type { BoardLayout } from "./columnLayout";
import {
  createAddBesideButton,
  createElement,
  createTrashButton,
  ignoreRepeatClicks,
  onPress,
  pixels,
} from "./domElements";

export interface RowHost {
  readonly select: (id: string) => void;
  readonly addRow: (row: number) => void;
  readonly removeRow: (row: number) => void;
}

export const ROW_HEADER_CLASS = "fn-row-header";
const SELECTED_CLASS = "fn-row-selected";
const DRAGGING_CLASS = "fn-row-dragging";
const LAST_CLASS = "fn-row-last";
const ROW_ID = /^row-(\d+)$/;

export function rowId(row: number): string {
  return `row-${String(row)}`;
}

export function rowOf(id: string | null): number | null {
  const row = ROW_ID.exec(id ?? "")?.[1];
  return row === undefined ? null : Number(row);
}

export class RowControls {
  private readonly strip: HTMLElement;
  private readonly headers: HTMLElement[] = [];

  constructor(
    board: HTMLElement,
    private readonly host: RowHost,
  ) {
    const doc = board.ownerDocument;
    this.strip = createElement(doc, "div", "fn-rows");
    this.strip.append(createElement(doc, "div", "fn-rows-corner"));
    board.prepend(this.strip);
  }

  show(count: number, layout: BoardLayout): void {
    this.strip.hidden = layout.stacked;
    while (this.headers.length > count) this.headers.pop()?.remove();
    while (this.headers.length < count) {
      const header = this.create(this.headers.length);
      this.headers.push(header);
      this.strip.append(header);
    }
    this.headers.forEach((header, row) => {
      header.style.top = pixels(rowTop(layout, row));
      header.style.height = pixels(layout.cardHeight);
      header.classList.toggle(LAST_CLASS, row === count - 1);
    });
  }

  mark(selectedId: string | null, draggedId: string | null): void {
    this.headers.forEach((header, row) => {
      header.classList.toggle(SELECTED_CLASS, rowId(row) === selectedId);
      header.classList.toggle(DRAGGING_CLASS, rowId(row) === draggedId);
    });
  }

  headerOf(id: string): HTMLElement | undefined {
    return this.headers[rowOf(id) ?? -1];
  }

  private create(row: number): HTMLElement {
    const doc = this.strip.ownerDocument;
    const name = String(row + 1);
    const header = createElement(doc, "div", ROW_HEADER_CLASS);
    header.tabIndex = 0;
    header.dataset.id = rowId(row);
    header.setAttribute("role", "group");
    header.setAttribute("aria-label", `Row ${name}`);
    const number = createElement(doc, "span", "fn-row-number");
    number.textContent = name;
    header.append(number, this.createToolbar(row));
    header.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
    header.addEventListener("click", (event) => {
      event.stopPropagation();
      this.host.select(rowId(row));
    });
    return header;
  }

  private createToolbar(row: number): HTMLElement {
    const doc = this.strip.ownerDocument;
    const toolbar = createElement(doc, "div", "fn-row-toolbar");
    const above = createAddBesideButton(
      doc,
      "fn-row-add",
      "before",
      "Add row above",
    );
    const below = createAddBesideButton(
      doc,
      "fn-row-add",
      "after",
      "Add row below",
    );
    const trash = createTrashButton(
      doc,
      "fn-row-delete",
      "Delete row and its cards",
    );
    ignoreRepeatClicks(toolbar);
    onPress(above, () => {
      this.host.addRow(row);
    });
    onPress(below, () => {
      this.host.addRow(row + 1);
    });
    onPress(trash, () => {
      this.host.removeRow(row);
    });
    toolbar.append(above, below, trash);
    return toolbar;
  }
}
