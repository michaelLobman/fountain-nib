import type { BoardColumn } from "./boardEntries";
import type { BoardLayout } from "./columnLayout";
import { createElement } from "./domElements";

interface ColumnElement {
  readonly root: HTMLElement;
  readonly name: HTMLElement;
  readonly count: HTMLElement;
}

export class ColumnControls {
  private readonly elements = new Map<string, ColumnElement>();
  private ids: readonly string[] = [];

  constructor(private readonly board: HTMLElement) {}

  show(columns: readonly BoardColumn[]): void {
    this.ids = columns.map(({ id }) => id);
    for (const [id, { root }] of this.elements) {
      if (this.ids.includes(id)) continue;
      root.remove();
      this.elements.delete(id);
    }
    for (const { id, column, cards } of columns) {
      const element = this.elements.get(id) ?? this.create(id);
      element.name.textContent = column?.name ?? "";
      element.count.textContent = String(cards.length);
    }
  }

  place(layout: BoardLayout): void {
    layout.columns.forEach(({ x, y, height }, i) => {
      const root = this.rootOf(this.ids[i] ?? "");
      if (!root) return;
      root.style.left = `${String(x)}px`;
      root.style.top = `${String(y)}px`;
      root.style.width = `${String(layout.cardWidth)}px`;
      root.style.height = `${String(height)}px`;
    });
  }

  rootOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.root;
  }

  private create(id: string): ColumnElement {
    const doc = this.board.ownerDocument;
    const root = createElement(doc, "section", "fn-column");
    const header = createElement(doc, "header", "fn-column-header");
    const name = createElement(doc, "div", "fn-column-name");
    const count = createElement(doc, "span", "fn-column-count");
    header.append(name, count);
    root.append(header);
    this.board.append(root);
    const element = { root, name, count };
    this.elements.set(id, element);
    return element;
  }
}
