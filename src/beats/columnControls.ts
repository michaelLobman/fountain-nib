import { defaultColumnName } from "./boardEntries";
import { isGap } from "./boardText";
import type { BoardColumn } from "./boardEntries";
import type { BoardLayout } from "./columnLayout";
import {
  createElement,
  createGapButton,
  createPlusButton,
  createTrashButton,
  onPress,
  pixels,
  placeBox,
} from "./domElements";

export interface ColumnHost {
  readonly startNaming: (id: string) => void;
  readonly rename: (id: string, name: string) => void;
  readonly stopNaming: () => void;
  readonly removeColumn: (id: string) => void;
  readonly addColumn: () => void;
  readonly addCardTo: (id: string) => void;
  readonly addGapTo: (id: string) => void;
}

interface ColumnElement {
  readonly root: HTMLElement;
  readonly header: HTMLElement;
  readonly name: HTMLInputElement;
  readonly count: HTMLElement;
  readonly addCard: HTMLButtonElement;
  readonly addGap: HTMLButtonElement;
}

const UNNAMED_CLASS = "fn-column-unnamed";

export class ColumnControls {
  private readonly elements = new Map<string, ColumnElement>();
  readonly addColumn: HTMLButtonElement;

  constructor(
    private readonly board: HTMLElement,
    private readonly host: ColumnHost,
  ) {
    this.addColumn = createPlusButton(
      board.ownerDocument,
      "fn-add-column",
      "Add column",
    );
    onPress(this.addColumn, host.addColumn);
    board.append(this.addColumn);
  }

  show(columns: readonly BoardColumn[]): void {
    const ids = new Set(columns.map(({ id }) => id));
    for (const [id, { root }] of this.elements) {
      if (ids.has(id)) continue;
      this.elements.delete(id);
      root.remove();
    }
    for (const [i, { id, column, cards }] of columns.entries()) {
      const { root, name, count } = this.elements.get(id) ?? this.create(id);
      const shown = column?.name ?? "";
      if (name.value !== shown) name.value = shown;
      name.placeholder = defaultColumnName(i);
      count.textContent = String(
        cards.filter(({ item }) => !isGap(item)).length,
      );
      root.classList.toggle(UNNAMED_CLASS, column === null);
    }
  }

  place(columns: readonly BoardColumn[], layout: BoardLayout): void {
    layout.columns.forEach(({ x, y, height, cardsEnd }, i) => {
      const element = this.elements.get(columns[i]?.id ?? "");
      if (!element) return;
      const { style } = element.root;
      style.left = pixels(x);
      style.top = pixels(y);
      style.width = pixels(layout.cardWidth);
      style.height = pixels(height);
      element.addCard.style.top = pixels(cardsEnd);
      element.addGap.style.top = pixels(cardsEnd);
    });
    placeBox(this.addColumn, layout.addColumn);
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
    ignoreRepeatClicks(trash);
    onPress(trash, () => {
      this.host.removeColumn(id);
    });
    const addCard = createPlusButton(doc, "fn-add-card", "Add card");
    onPress(addCard, () => {
      this.host.addCardTo(id);
    });
    const addGap = createGapButton(doc, "fn-add-gap", "Add gap");
    addGap.tabIndex = 0;
    onPress(addGap, () => {
      this.host.addGapTo(id);
    });
    header.append(createBadge(doc, name, [trash, count]));
    root.append(header, addCard, addGap);
    this.board.append(root);
    const element = { root, header, name, count, addCard, addGap };
    this.elements.set(id, element);
    return element;
  }

  private createName(id: string): HTMLInputElement {
    const name = this.board.ownerDocument.createElement("input");
    name.type = "text";
    name.className = "fn-column-name";
    name.spellcheck = true;
    name.addEventListener("focus", () => {
      this.host.startNaming(id);
    });
    name.addEventListener("input", () => {
      this.host.rename(id, name.value);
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

function createBadge(
  doc: Document,
  name: HTMLInputElement,
  extras: readonly HTMLElement[],
): HTMLElement {
  const badge = createElement(doc, "div", "fn-column-badge");
  badge.append(name, ...extras);
  badge.addEventListener("mousedown", (event) => {
    if (event.target !== name) event.preventDefault();
  });
  badge.addEventListener("click", (event) => {
    event.stopPropagation();
    if (doc.activeElement === name) return;
    name.focus();
    name.setSelectionRange(name.value.length, name.value.length);
  });
  return badge;
}

// The trash can appears under the pointer when a click starts naming, so the
// second click of a double-click would delete the column.
function ignoreRepeatClicks(button: HTMLElement): void {
  button.addEventListener("click", (event) => {
    if (event.detail <= 1) return;
    event.stopImmediatePropagation();
  });
}
