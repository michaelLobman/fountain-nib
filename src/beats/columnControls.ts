import { countedCards, defaultColumnName } from "./boardEntries";
import type { BoardColumn } from "./boardEntries";
import type { BoardLayout } from "./columnLayout";
import {
  createAddColumnButton,
  createElement,
  createGapButton,
  createPencilButton,
  createPlusButton,
  createTrashButton,
  onPress,
  pixels,
  placeBox,
} from "./domElements";

export interface ColumnHost {
  readonly select: (id: string) => void;
  readonly startNaming: (id: string) => void;
  readonly rename: (id: string, name: string) => void;
  readonly stopNaming: (id: string) => void;
  readonly removeColumn: (id: string) => void;
  readonly addColumn: () => void;
  readonly addColumnBefore: (id: string) => void;
  readonly addColumnAfter: (id: string) => void;
  readonly addCardTo: (id: string) => void;
  readonly addGapTo: (id: string) => void;
}

interface ColumnElement {
  readonly root: HTMLElement;
  readonly header: HTMLElement;
  readonly name: HTMLInputElement;
  readonly count: HTMLElement;
  readonly editButton: HTMLButtonElement;
  readonly addCard: HTMLButtonElement;
  readonly addGap: HTMLButtonElement;
}

export const HEADER_CLASS = "fn-column-header";
const NOTHING_TO_DELETE_CLASS = "fn-column-nothing-to-delete";
const SELECTED_CLASS = "fn-column-selected";
const TYPING_CLASS = "fn-column-typing";
const DRAGGING_CLASS = "fn-column-dragging";
const STACKED_CLASS = "fn-board-stacked";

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
      const { root, header, name, count } =
        this.elements.get(id) ?? this.create(id);
      const shown = column?.name ?? "";
      if (name.value !== shown) name.value = shown;
      name.placeholder = defaultColumnName(i);
      count.textContent = countedCards(cards);
      header.setAttribute("aria-label", shown.trim() || name.placeholder);
      root.classList.toggle(
        NOTHING_TO_DELETE_CLASS,
        column === null && cards.length === 0,
      );
    }
  }

  mark(
    selectedId: string | null,
    typingId: string | null,
    draggedId: string | null,
  ): void {
    for (const [id, { root, editButton }] of this.elements) {
      const typing = id === typingId;
      root.classList.toggle(SELECTED_CLASS, id === selectedId);
      root.classList.toggle(TYPING_CLASS, typing);
      root.classList.toggle(DRAGGING_CLASS, id === draggedId);
      editButton.setAttribute("aria-pressed", String(typing));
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
    this.board.classList.toggle(STACKED_CLASS, layout.stacked);
    placeBox(this.addColumn, layout.addColumn);
  }

  rootOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.root;
  }

  headerOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.header;
  }

  focusName(id: string): void {
    const name = this.elements.get(id)?.name;
    if (!name || name.ownerDocument.activeElement === name) return;
    name.focus();
    name.setSelectionRange(name.value.length, name.value.length);
  }

  private create(id: string): ColumnElement {
    const doc = this.board.ownerDocument;
    const root = createElement(doc, "section", "fn-column");
    const header = createElement(doc, "header", HEADER_CLASS);
    header.tabIndex = 0;
    header.dataset.id = id;
    header.setAttribute("role", "group");
    const name = this.createName(id);
    const count = createElement(doc, "span", "fn-column-count");
    const { toolbar, editButton } = this.createToolbar(id, name);
    const addCard = createPlusButton(doc, "fn-add-card", "Add card");
    onPress(addCard, () => {
      this.host.addCardTo(id);
    });
    const addGap = createGapButton(doc, "fn-add-gap", "Add gap");
    addGap.tabIndex = 0;
    onPress(addGap, () => {
      this.host.addGapTo(id);
    });
    header.append(this.createBadge(id, name, [count, toolbar]));
    root.append(header, addCard, addGap);
    this.board.append(root);
    const element = {
      root,
      header,
      name,
      count,
      editButton,
      addCard,
      addGap,
    };
    this.elements.set(id, element);
    return element;
  }

  private createName(id: string): HTMLInputElement {
    const name = this.board.ownerDocument.createElement("input");
    name.type = "text";
    name.className = "fn-column-name";
    name.spellcheck = true;
    name.tabIndex = -1;
    name.setAttribute("aria-label", "Column name");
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
      this.host.stopNaming(id);
    });
    return name;
  }

  private createToolbar(
    id: string,
    name: HTMLInputElement,
  ): { toolbar: HTMLElement; editButton: HTMLButtonElement } {
    const doc = this.board.ownerDocument;
    const toolbar = createElement(doc, "div", "fn-column-toolbar");
    const editButton = createPencilButton(
      doc,
      "fn-column-edit",
      "Rename column (Enter)",
    );
    const addBefore = createAddColumnButton(doc, "before", "Add column before");
    const addAfter = createAddColumnButton(
      doc,
      "after",
      "Add column after (Shift+N)",
    );
    const trash = createTrashButton(
      doc,
      "fn-column-delete",
      "Delete column and its cards",
    );
    ignoreRepeatClicks(toolbar);
    onPress(editButton, () => {
      if (doc.activeElement === name) this.host.stopNaming(id);
      else this.focusName(id);
    });
    onPress(addBefore, () => {
      this.host.addColumnBefore(id);
    });
    onPress(addAfter, () => {
      this.host.addColumnAfter(id);
    });
    onPress(trash, () => {
      this.host.removeColumn(id);
    });
    toolbar.append(editButton, addBefore, addAfter, trash);
    return { toolbar, editButton };
  }

  private createBadge(
    id: string,
    name: HTMLInputElement,
    rows: readonly HTMLElement[],
  ): HTMLElement {
    const doc = this.board.ownerDocument;
    const badge = createElement(doc, "div", "fn-column-badge");
    badge.append(name, ...rows);
    badge.addEventListener("mousedown", (event) => {
      if (event.target !== name) event.preventDefault();
    });
    badge.addEventListener("click", (event) => {
      event.stopPropagation();
      if (event.target === name && doc.activeElement === name) return;
      this.host.select(id);
    });
    badge.addEventListener("dblclick", () => {
      this.focusName(id);
    });
    return badge;
  }
}

// The toolbar appears under the pointer when a click selects the header, so
// the second click of a double-click would press one of its buttons.
function ignoreRepeatClicks(toolbar: HTMLElement): void {
  toolbar.addEventListener(
    "click",
    (event) => {
      if (event.detail > 1) event.stopPropagation();
    },
    { capture: true },
  );
}
