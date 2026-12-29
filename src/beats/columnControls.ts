import type { BoardColumn } from "./boardEntries";
import type { BoardLayout } from "./columnLayout";
import { createElement, createTrashButton } from "./domElements";

export interface ColumnHost {
  readonly startNaming: (id: string) => void;
  readonly rename: (id: string, name: string) => void;
  readonly stopNaming: () => void;
  readonly removeColumn: (id: string) => void;
  readonly addColumn: () => void;
  readonly addCardTo: (id: string) => void;
}

interface ColumnElement {
  readonly root: HTMLElement;
  readonly header: HTMLElement;
  readonly name: HTMLInputElement;
  readonly count: HTMLElement;
  readonly addCard: HTMLButtonElement;
}

const UNNAMED_CLASS = "fn-column-unnamed";

export class ColumnControls {
  private readonly elements = new Map<string, ColumnElement>();
  private readonly addColumn: HTMLButtonElement;
  private ids: readonly string[] = [];

  constructor(
    private readonly board: HTMLElement,
    private readonly host: ColumnHost,
  ) {
    this.addColumn = addButton(
      board.ownerDocument,
      "fn-add-column",
      "Add column",
      host.addColumn,
    );
    board.append(this.addColumn);
  }

  show(columns: readonly BoardColumn[]): void {
    this.ids = columns.map(({ id }) => id);
    for (const [id, { root }] of this.elements) {
      if (this.ids.includes(id)) continue;
      this.elements.delete(id);
      root.remove();
    }
    for (const { id, column, cards } of columns) {
      const { root, name, count } = this.elements.get(id) ?? this.create(id);
      const shown = column?.name ?? "";
      if (name.value !== shown) name.value = shown;
      count.textContent = String(cards.length);
      root.classList.toggle(UNNAMED_CLASS, column === null);
    }
  }

  place(layout: BoardLayout): void {
    layout.columns.forEach(({ x, y, height, cardsEnd }, i) => {
      const element = this.elements.get(this.ids[i] ?? "");
      if (!element) return;
      const { style } = element.root;
      style.left = `${String(x)}px`;
      style.top = `${String(y)}px`;
      style.width = `${String(layout.cardWidth)}px`;
      style.height = `${String(height)}px`;
      element.addCard.style.top = `${String(cardsEnd)}px`;
    });
    const { style } = this.addColumn;
    style.left = `${String(layout.addColumn.x)}px`;
    style.top = `${String(layout.addColumn.y)}px`;
    style.width = `${String(layout.cardWidth)}px`;
  }

  rootOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.root;
  }

  headerOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.header;
  }

  focusName(id: string): void {
    this.elements.get(id)?.name.focus();
  }

  private create(id: string): ColumnElement {
    const doc = this.board.ownerDocument;
    const root = createElement(doc, "section", "fn-column");
    const header = createElement(doc, "header", "fn-column-header");
    const name = this.createName(id);
    const count = createElement(doc, "span", "fn-column-count");
    const trash = createTrashButton(doc, "fn-column-delete", "Delete column");
    trash.tabIndex = 0;
    onPress(trash, () => {
      this.host.removeColumn(id);
    });
    const addCard = addButton(doc, "fn-add-card", "Add card", () => {
      this.host.addCardTo(id);
    });
    header.append(name, trash, count);
    root.append(header, addCard);
    this.board.append(root);
    const element = { root, header, name, count, addCard };
    this.elements.set(id, element);
    return element;
  }

  private createName(id: string): HTMLInputElement {
    const name = this.board.ownerDocument.createElement("input");
    name.type = "text";
    name.className = "fn-column-name";
    name.placeholder = "Column name";
    name.spellcheck = true;
    name.addEventListener("focus", () => {
      this.host.startNaming(id);
    });
    name.addEventListener("input", () => {
      this.host.rename(id, name.value);
    });
    name.addEventListener("click", (event) => {
      event.stopPropagation();
    });
    name.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      if (event.key !== "Enter" && event.key !== "Escape") return;
      event.preventDefault();
      this.host.stopNaming();
    });
    return name;
  }
}

function addButton(
  doc: Document,
  className: string,
  label: string,
  press: () => void,
): HTMLButtonElement {
  const add = doc.createElement("button");
  add.type = "button";
  add.className = className;
  add.textContent = label;
  onPress(add, press);
  return add;
}

function onPress(button: HTMLButtonElement, press: () => void): void {
  button.addEventListener("mousedown", (event) => {
    event.preventDefault();
  });
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    press();
  });
}
