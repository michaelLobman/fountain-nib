import {
  CARD_COLORS,
  GAP_FILL,
  cardColorNamed,
  isGap,
  singleLineTitle,
} from "./boardText";
import type { Board, Card, CardColor, CardFill } from "./boardText";
import {
  countedCards,
  defaultColumnName,
  idToSelect,
  placeOf,
  sameEntries,
  shapesOf,
} from "./boardEntries";
import type { BoardColumn } from "./boardEntries";
import { BoardModel } from "./boardModel";
import {
  ADD_CARD_CLASS,
  ADD_GAP_CLASS,
  CARD_CLASS,
  COLOR_BUTTON_CLASS,
  DELETE_CLASS,
  EDIT_CLASS,
  FLIP_CLASS,
  SWATCH_CLASS,
  TITLE_CLASS,
  TOOLBAR_CLASS,
  createAddButton,
  createCardElement,
  createFlipAllButton,
  fitCards,
  fitTitleField,
  isCardControl,
  showCard,
  showHasDescription,
  showSide,
  showTitleText,
} from "./cardElement";
import type { CardElement, Side } from "./cardElement";
import { ItemDrag } from "./itemDrag";
import type { PressedItem } from "./itemDrag";
import { ColumnDragPreview } from "./columnDragPreview";
import { DragPreview } from "./dragPreview";
import {
  isDomElement,
  onPress,
  pixels,
  setStyle,
  translate,
} from "./domElements";
import { ColumnControls, HEADER_CLASS } from "./columnControls";
import {
  CARDS_TOP,
  HEADER_HEIGHT,
  MARGIN,
  ROOM_BELOW,
  cardBox,
  cardCenter,
  cardNearest,
  clamp,
  layoutFor,
  placeToMove,
  steppedSize,
} from "./columnLayout";
import type {
  BoardLayout,
  Box,
  CardSize,
  Direction,
  Place,
  Point,
} from "./columnLayout";

export interface BeatBoardOptions {
  readonly onChange: () => void;
  readonly confirmDelete: (
    what: string,
    onAnswer: (confirmed: boolean) => void,
  ) => void;
  readonly onDelete: (what: string, undo: () => void) => void;
  readonly onCardSize: (size: CardSize) => void;
  readonly mobile: boolean;
}

type Field = "title" | "description";

const SELECTED_CLASS = "fn-card-selected";
const TYPING_CLASS = "fn-card-typing";
const PICKING_CLASS = "fn-card-picking";
const DRAGGING_CLASS = "fn-card-dragging";
const IN_SELECTED_COLUMN_CLASS = "fn-card-in-selected-column";
const MOVING_ALONG_CLASS = "fn-card-moving-along";
const PLACING_CLASS = "fn-card-placing";
const APPEAR_MS = 180;
const ARROWS: Readonly<Record<string, Direction>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
const SIZE_STEPS: Readonly<Record<string, 1 | -1>> = {
  "-": -1,
  "=": 1,
  "+": 1,
};
const FIELD_ON: Readonly<Record<Side, Field>> = {
  front: "title",
  back: "description",
};
const COLOR_KEYS: ReadonlyMap<string, CardColor> = new Map(
  CARD_COLORS.map((color, i) => [String(i + 1), color]),
);

export class BeatBoard {
  private readonly model = new BoardModel();
  private readonly elements = new Map<string, CardElement>();
  private readonly placed = new WeakSet<HTMLElement>();
  private selectedId: string | null = null;
  private boardSide: Side = "front";
  private flippedId: string | null = null;
  private pickingId: string | null = null;
  private wantedSize: CardSize = "normal";
  private paneWidth = 0;
  private layout: BoardLayout = layoutFor({ width: 0, height: 0 }, []);
  private readonly container: HTMLElement;
  private readonly scroller: HTMLElement;
  private readonly board: HTMLElement;
  private readonly flipAll: HTMLButtonElement;
  private readonly columns: ColumnControls;
  private readonly drag: ItemDrag;
  private readonly preview: DragPreview;
  private readonly columnPreview: ColumnDragPreview;
  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    private readonly options: BeatBoardOptions,
  ) {
    const doc = container.ownerDocument;
    this.container = container;
    this.scroller = doc.createElement("div");
    this.scroller.className = "fn-board-scroller";
    this.board = doc.createElement("div");
    this.board.className = "fn-board";
    this.board.tabIndex = -1;
    this.preview = new DragPreview(this.board, this.model);
    this.columnPreview = new ColumnDragPreview(this.board);
    const add = createAddButton(doc);
    this.flipAll = createFlipAllButton(doc);
    this.scroller.append(this.board);
    container.append(this.scroller, this.flipAll, add);
    this.columns = new ColumnControls(this.board, {
      select: (id) => {
        if (this.drag.consumeClick()) return;
        this.finishTyping();
        this.selectInPlace(id);
      },
      startNaming: (id) => {
        this.startNaming(id);
      },
      rename: (id, name) => {
        this.renameColumn(id, name);
      },
      stopNaming: (id) => {
        this.selectWithoutTyping(id);
      },
      removeColumn: (id) => {
        this.askToRemoveColumn(id);
      },
      addColumn: () => {
        this.addColumn(this.model.columns().length);
      },
      addColumnBefore: (id) => {
        this.addColumnBeside(id, 0);
      },
      addColumnAfter: (id) => {
        this.addColumnBeside(id, 1);
      },
      addCardTo: (id) => {
        this.addCardTo(id);
      },
      addGapTo: (id) => {
        this.addGapTo(id);
      },
    });
    this.drag = new ItemDrag(this.scroller, this.board, {
      itemAt: (target) => this.cardAt(target) ?? this.headerAt(target),
      isControl: (target) =>
        isCardControl(target) ||
        (isDomElement(target) && target.closest("button") !== null),
      canLift: (id) => this.model.typingId !== id,
      lift: (id) => {
        this.lift(id);
      },
      moveTo: (id, point) => {
        this.dragTo(id, point);
      },
      drop: (id, cancelled) => {
        this.drop(id, cancelled);
      },
    });
    onPress(add, () => {
      this.addCard();
    });
    onPress(this.flipAll, () => {
      this.flipAllCards();
    });
    this.board.addEventListener("click", (event) => {
      this.onClick(event);
    });
    this.board.addEventListener("dblclick", (event) => {
      this.onDoubleClick(event);
    });
    this.board.addEventListener("mousedown", (event) => {
      if (isCardControl(event.target)) event.preventDefault();
    });
    this.board.addEventListener("input", (event) => {
      this.onInput(event);
    });
    this.board.addEventListener("paste", (event) => {
      this.onPaste(event);
    });
    this.board.addEventListener("focusin", (event) => {
      this.onFocusIn(event);
    });
    this.board.addEventListener("focusout", (event) => {
      this.onFocusOut(event);
    });
    container.addEventListener("keydown", (event) => {
      this.onKeyDown(event);
    });
    this.resizeObserver = new ResizeObserver(() => {
      this.onResize();
    });
    this.resizeObserver.observe(this.scroller);
  }

  get isTyping(): boolean {
    return this.model.typingId !== null;
  }

  private get isDragging(): boolean {
    return this.drag.itemId !== null;
  }

  get canUndo(): boolean {
    return this.model.canUndo;
  }

  contents(): Board {
    return this.model.contents();
  }

  markSaved(): void {
    this.model.markSaved();
  }

  load(board: Board): void {
    this.abortDrag();
    const { isTyping } = this;
    this.model.load(board);
    if (isTyping) this.leaveField();
    this.showFronts();
    this.wantedSize = "normal";
    this.render();
  }

  show(board: Board): void {
    this.abortDrag();
    const { isTyping } = this;
    const { keptTyping } = this.model.show(board);
    if (isTyping && !keptTyping) this.leaveField();
    this.render();
    if (keptTyping) this.options.onChange();
  }

  undo(): boolean {
    return this.restore(() => this.model.undo());
  }

  redo(): boolean {
    return this.restore(() => this.model.redo());
  }

  private restore(step: () => boolean): boolean {
    if (this.isDragging || this.isTyping) return false;
    if (step()) {
      this.showCommitted();
      this.focus();
    }
    return true;
  }

  private stepCardSize(step: 1 | -1): void {
    this.setCardSize(
      steppedSize(this.scroller.clientWidth, this.layout.size, step),
    );
  }

  toggleSmallCards(): void {
    this.setCardSize(this.layout.size === "small" ? "normal" : "small");
  }

  setCardSize(size: CardSize): void {
    if (this.isDragging) return;
    this.wantedSize = size;
    if (size === this.layout.size) return;
    this.stopTyping();
    const held = this.cardToHold();
    const before = held && cardCenter(this.layout, held);
    const { scrollLeft, scrollTop } = this.scroller;
    for (const { root } of this.elements.values()) {
      this.placeWithoutSliding(root);
    }
    this.arrange();
    if (held && before) {
      const after = cardCenter(this.layout, held);
      this.scroller.scrollLeft = scrollLeft + after.x - before.x;
      this.scroller.scrollTop = scrollTop + after.y - before.y;
      this.revealPlace(held);
    }
    if (this.selectedId !== null) this.revealHeader(this.selectedId);
    this.focus();
  }

  private cardToHold(): Place | null {
    const { scrollLeft, scrollTop, clientWidth, clientHeight } = this.scroller;
    const selected =
      this.selectedId === null
        ? null
        : placeOf(this.model.columns(), this.selectedId);
    if (selected) {
      const { x, y } = cardCenter(this.layout, selected);
      const inView =
        clamp(x, scrollLeft, scrollLeft + clientWidth) === x &&
        clamp(y, scrollTop, scrollTop + clientHeight) === y;
      if (inView) return selected;
    }
    return cardNearest(this.layout, {
      x: scrollLeft + clientWidth / 2,
      y: scrollTop + clientHeight / 2,
    });
  }

  addCard(): void {
    this.finishTyping();
    this.insertCard(
      this.placeBelowSelected(),
      colorOf(this.model.card(this.selectedId)),
    );
  }

  private addCardTo(columnId: string): void {
    this.finishTyping();
    const cards = this.columnOf(columnId)?.cards;
    this.insertCard(
      this.endOfColumn(columnId),
      colorOf(cards?.find(({ id }) => id === this.selectedId)?.item),
    );
  }

  private insertCard(at: number, color?: CardColor): void {
    const id = this.insert(at, color);
    this.edit(id, "title");
    this.appear(id);
  }

  private addGap(): void {
    this.stopTyping();
    this.insertGap(this.placeBelowSelected());
  }

  private addGapTo(columnId: string): void {
    this.stopTyping();
    this.insertGap(this.endOfColumn(columnId));
  }

  private insertGap(at: number): void {
    const id = this.insert(at, GAP_FILL);
    this.select(id, true);
    this.appear(id);
  }

  private insert(at: number, fill?: CardFill): string {
    const id = this.model.addCard(at, fill);
    this.showCommitted();
    return id;
  }

  private placeBelowSelected(): number {
    const column = this.columnOf(this.selectedId);
    if (column) return column.start;
    const selected = this.model.indexOf(this.selectedId);
    return selected === -1 ? this.model.entries.length : selected + 1;
  }

  private endOfColumn(id: string): number {
    const column = this.columnOf(id);
    return column
      ? column.start + column.cards.length
      : this.model.entries.length;
  }

  private columnOf(id: string | null): BoardColumn | undefined {
    return this.model.columns().find((column) => column.id === id);
  }

  private cardIdsIn(columnId: string | null): ReadonlySet<string> {
    return new Set(this.columnOf(columnId)?.cards.map(({ id }) => id));
  }

  private columnIndexOf(id: string): number {
    return this.model.columns().findIndex((column) => column.id === id);
  }

  private isPlainCard(id: string): boolean {
    const card = this.model.card(id);
    return card !== undefined && !isGap(card);
  }

  focus(): void {
    if (!this.container.contains(this.container.ownerDocument.activeElement)) {
      this.board.focus({ preventScroll: true });
    }
  }

  destroy(): void {
    this.resizeObserver.disconnect();
    this.abortDrag();
  }

  private showCommitted(): void {
    this.render();
    this.options.onChange();
  }

  private askToRemoveCard(id: string): void {
    this.finishTyping();
    const card = this.model.card(id);
    if (!card) return;
    const remove = () => {
      this.removeCard(id);
    };
    if (isBlank(card)) remove();
    else this.confirmDelete(id, describedCard(card), remove);
  }

  private askToRemoveColumn(id: string): void {
    this.finishTyping();
    const column = this.columnOf(id);
    if (!column) return;
    const remove = () => {
      this.removeColumn(id);
    };
    if (!hasCards(column)) remove();
    else {
      const what = describedColumn(column, this.columnIndexOf(id));
      this.confirmDelete(id, what, remove);
    }
  }

  private confirmDelete(id: string, what: string, remove: () => void): void {
    const asked = this.model.entries;
    this.options.confirmDelete(what, (confirmed) => {
      if (!sameEntries(this.model.entries, asked)) return;
      if (confirmed) remove();
      else this.selectInPlace(id);
    });
  }

  private removeCard(id: string): void {
    this.finishTyping();
    const columns = this.model.columns();
    const place = placeOf(columns, id);
    const card = this.model.card(id);
    if (!place || !card) return;
    const { cards = [] } = columns[place.column] ?? {};
    const next = cards[place.index + 1] ?? cards[place.index - 1];
    this.model.removeCard(id);
    this.showCommitted();
    this.select(next?.id ?? null, true);
    if (!next) this.board.focus();
    this.announceDelete(describedCard(card));
  }

  private announceDelete(what: string): void {
    const afterDelete = this.model.entries;
    this.options.onDelete(what, () => {
      this.finishTyping();
      if (sameEntries(this.model.entries, afterDelete)) this.undo();
    });
  }

  private addColumn(index: number): void {
    this.finishTyping();
    const id = this.model.addColumn(index);
    this.showCommitted();
    this.columns.focusName(id);
    this.reveal(id);
  }

  private addColumnBeside(itemId: string | null, offset: 0 | 1): void {
    this.finishTyping();
    const columns = this.model.columns();
    const beside = columns.findIndex(
      ({ id, cards }) =>
        id === itemId || cards.some((card) => card.id === itemId),
    );
    this.addColumn(beside === -1 ? columns.length : beside + offset);
  }

  private startNaming(id: string): void {
    if (this.model.typingId === id) return;
    this.startTyping(id);
    this.select(id, false);
  }

  private startTyping(id: string): void {
    this.finishTyping();
    this.model.startTyping(id);
  }

  private renameColumn(id: string, typed: string): void {
    this.startNaming(id);
    this.model.typeColumnName(id, singleLineTitle(typed));
    this.columns.show(this.model.columns());
    this.options.onChange();
  }

  private removeColumn(id: string): void {
    this.finishTyping();
    const index = this.columnIndexOf(id);
    const removed = this.columnOf(id);
    if (!removed || (!removed.column && removed.cards.length === 0)) return;
    this.model.removeColumn(removed);
    this.showCommitted();
    this.select(null, false);
    this.board.focus({ preventScroll: true });
    this.announceDelete(describedColumn(removed, index));
  }

  private paint(id: string, color: CardColor): void {
    if (!this.isPlainCard(id)) return;
    this.pickingId = null;
    if (this.model.paint(id, color)) this.showCommitted();
    else this.updateClasses();
  }

  private moveCard(id: string, to: Place): void {
    this.model.reorder(this.model.withCardAt(id, to));
    this.showCommitted();
    this.select(id, true);
  }

  private moveColumn(id: string, to: number): void {
    if (this.model.moveColumn(id, to)) this.showCommitted();
    this.select(id, true);
  }

  private edit(id: string, field: Field): void {
    const element = this.elements.get(id);
    if (!element || !this.isPlainCard(id)) return;
    if (this.model.typingId !== id) this.startTyping(id);
    this.flippedId = FIELD_ON[this.boardSide] === field ? null : id;
    this.select(id, false);
    this.reveal(id);
    const area = field === "title" ? element.title : element.description;
    if (field === "title") fitTitleField(area);
    if (area.ownerDocument.activeElement === area) return;
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  }

  private flipCard(id: string): void {
    if (!this.isPlainCard(id)) return;
    this.pickingId = null;
    if (this.model.typingId === id) {
      this.edit(id, FIELD_ON[opposite(this.sideOf(id))]);
      return;
    }
    this.flippedId = this.flippedId === id ? null : id;
    this.select(id, false);
  }

  flipAllCards(): void {
    if (this.elements.size === 0) return;
    this.stopTyping();
    this.pickingId = null;
    this.boardSide = opposite(this.boardSide);
    this.flippedId = null;
    this.updateClasses();
  }

  private stopTyping(): void {
    const { typingId } = this.model;
    if (typingId !== null) this.selectWithoutTyping(typingId);
  }

  private sideOf(id: string): Side {
    return id === this.flippedId ? opposite(this.boardSide) : this.boardSide;
  }

  private finishTyping(): void {
    const { typingId } = this.model;
    if (typingId === null) return;
    this.flippedId = null;
    const element = this.elements.get(typingId);
    if (element) element.description.scrollTop = 0;
    this.model.finishTyping();
    this.render();
    if (element) fitCards([element]);
  }

  private leaveField(): void {
    const active = this.container.ownerDocument.activeElement;
    if (isDomElement(active) && this.board.contains(active)) {
      active.blur();
      this.board.focus({ preventScroll: true });
    }
    this.select(null, false);
  }

  private select(id: string | null, focus: boolean): void {
    if (id !== this.selectedId) this.pickingId = null;
    if (id !== this.flippedId) this.flippedId = null;
    this.selectedId = id;
    this.updateClasses();
    if (id && focus) {
      this.focusItem(id);
      this.reveal(id);
    }
  }

  private selectInPlace(id: string): void {
    this.select(id, false);
    this.focusItem(id);
  }

  private focusItem(id: string): void {
    const item = this.elements.get(id)?.root ?? this.columns.headerOf(id);
    (item ?? this.board).focus({ preventScroll: true });
  }

  private updateClasses(): void {
    const dragging = this.drag.itemId;
    const movingAlong = this.cardIdsIn(dragging);
    const inSelectedColumn = this.cardIdsIn(this.selectedId);
    for (const [id, element] of this.elements) {
      const { classList } = element.root;
      classList.toggle(SELECTED_CLASS, id === this.selectedId);
      classList.toggle(TYPING_CLASS, id === this.model.typingId);
      classList.toggle(PICKING_CLASS, id === this.pickingId);
      classList.toggle(DRAGGING_CLASS, id === dragging);
      classList.toggle(MOVING_ALONG_CLASS, movingAlong.has(id));
      classList.toggle(IN_SELECTED_COLUMN_CLASS, inSelectedColumn.has(id));
      element.editButton.setAttribute(
        "aria-pressed",
        String(id === this.model.typingId),
      );
      showSide(element, this.sideOf(id));
    }
    this.columns.mark(this.selectedId, this.model.typingId, dragging);
  }

  private render(): void {
    const cards = this.model.cards();
    const ids = new Set(cards.map((entry) => entry.id));
    for (const [id, element] of this.elements) {
      if (ids.has(id)) continue;
      element.root.remove();
      this.elements.delete(id);
    }
    const changed: CardElement[] = [];
    for (const { id, item } of cards) {
      let element = this.elements.get(id);
      if (!element) {
        element = createCardElement(this.board.ownerDocument, id);
        this.board.append(element.root);
        this.elements.set(id, element);
      }
      if (showCard(element, item)) changed.push(element);
    }
    if (
      this.selectedId !== null &&
      !ids.has(this.selectedId) &&
      !this.columnOf(this.selectedId)
    ) {
      this.selectedId = null;
    }
    if (this.pickingId !== null && !ids.has(this.pickingId)) {
      this.pickingId = null;
    }
    this.updateClasses();
    if (cards.length === 0) this.resetEmptyBoard();
    this.flipAll.hidden = cards.length === 0;
    this.arrange();
    this.orderElements();
    fitCards(changed);
  }

  private showFronts(): void {
    this.boardSide = "front";
    this.flippedId = null;
  }

  private resetEmptyBoard(): void {
    this.showFronts();
    if (this.flipAll.ownerDocument.activeElement === this.flipAll) {
      this.board.focus({ preventScroll: true });
    }
  }

  private orderElements(): void {
    const roots = this.model
      .columns()
      .flatMap(({ id, cards }) => [
        this.columns.rootOf(id) ?? [],
        ...cards.map((card) => this.elements.get(card.id)?.root ?? []),
      ])
      .flat()
      .concat(this.columns.addColumn);
    const active = this.board.ownerDocument.activeElement;
    const pivot = Math.max(
      0,
      roots.findIndex((root) => root.contains(active)),
    );
    const anchor = roots[pivot];
    if (!anchor) return;
    let next: Element = anchor;
    for (const root of roots.slice(0, pivot).reverse()) {
      if (root.nextElementSibling !== next) this.board.insertBefore(root, next);
      next = root;
    }
    let previous: Element = anchor;
    for (const root of roots.slice(pivot + 1)) {
      if (previous.nextElementSibling !== root) previous.after(root);
      previous = root;
    }
  }

  private onResize(): void {
    this.arrange();
    const id = this.model.typingId;
    if (id === null) return;
    this.columns.headerOf(id)?.scrollIntoView({ block: "nearest" });
    const title = this.elements.get(id)?.title;
    if (title && this.sideOf(id) === "front") fitTitleField(title);
    this.reveal(id);
  }

  private arrange(): void {
    const { size, cardWidth, cardHeight } = this.layout;
    const { clientWidth: width, clientHeight: height } = this.scroller;
    const wasHidden = this.paneWidth === 0;
    this.paneWidth = width;
    const columns = this.preview.columns();
    this.layout = layoutFor(
      { width, height },
      columns.map(shapesOf),
      this.wantedSize,
    );
    this.board.dataset.fnCardSize = this.layout.size;
    if (this.layout.size !== size) this.options.onCardSize(this.layout.size);
    this.columns.show(columns);
    this.columns.place(columns, this.layout);
    setStyle(this.board, "width", pixels(this.layout.width));
    setStyle(this.board, "height", pixels(this.layout.height));
    columns.forEach(({ cards }, column) => {
      cards.forEach(({ id }, index) => {
        this.placeCard(id, cardBox(this.layout, { column, index }));
      });
    });
    const resized =
      this.layout.cardWidth !== cardWidth ||
      this.layout.cardHeight !== cardHeight;
    if (width > 0 && (resized || wasHidden))
      fitCards([...this.elements.values()]);
  }

  private placeCard(id: string, box: Box): void {
    const root = this.elements.get(id)?.root;
    if (!root) return;
    setStyle(root, "width", pixels(box.width));
    setStyle(root, "height", pixels(box.height));
    if (id === this.drag.itemId) return;
    if (!this.placed.has(root)) this.placeWithoutSliding(root);
    setStyle(root, "transform", translate(box));
  }

  private placeWithoutSliding(root: HTMLElement): void {
    this.placed.add(root);
    root.classList.add(PLACING_CLASS);
    root.ownerDocument.defaultView?.requestAnimationFrame(() => {
      root.classList.remove(PLACING_CLASS);
    });
  }

  private reveal(id: string): void {
    const place = placeOf(this.model.columns(), id);
    if (place) this.revealPlace(place);
    else this.revealHeader(id);
  }

  private revealHeader(id: string): void {
    const index = this.columnIndexOf(id);
    const column = this.layout.columns[index];
    if (!column) return;
    const { x, y, height } = column;
    this.revealAcross(x);
    const { scrollTop, clientHeight } = this.scroller;
    const inView =
      scrollTop <= y + height - HEADER_HEIGHT &&
      scrollTop + clientHeight >= y + HEADER_HEIGHT;
    if (!inView) this.scroller.scrollTop = y;
  }

  private revealAcross(x: number): void {
    const { scroller } = this;
    scroller.scrollLeft = scrolledTo(
      scroller.scrollLeft,
      scroller.clientWidth,
      x - MARGIN,
      x + this.layout.cardWidth + MARGIN,
    );
  }

  private revealPlace(place: Place): void {
    const { x, y, height } = cardBox(this.layout, place);
    const { scroller } = this;
    this.revealAcross(x);
    scroller.scrollTop = scrolledTo(
      scroller.scrollTop,
      scroller.clientHeight,
      y - CARDS_TOP,
      y + height + ROOM_BELOW,
    );
  }

  private appear(id: string): void {
    const root = this.elements.get(id)?.root;
    const view = root?.ownerDocument.defaultView;
    if (!root || !view || prefersReducedMotion(view)) return;
    root.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: APPEAR_MS,
      easing: "ease-out",
    });
  }

  private lift(id: string): void {
    this.pickingId = null;
    this.finishTyping();
    if (!this.columnOf(id)) this.preview.start(id);
    this.selectInPlace(id);
    this.arrange();
  }

  private dragTo(id: string, point: Point): void {
    const header = this.columns.headerOf(id);
    if (header) {
      this.columnPreview.show(
        header,
        this.columnIndexOf(id),
        point,
        this.layout,
        this.scroller.scrollTop,
      );
      return;
    }
    const root = this.elements.get(id)?.root;
    if (!root) return;
    if (this.preview.moveTo(id, point, this.layout)) this.arrange();
    this.preview.show(root, point, this.layout);
  }

  private drop(id: string, cancelled: boolean): void {
    if (this.columnOf(id)) {
      const to = this.columnPreview.finish();
      if (cancelled || to === null) this.select(id, true);
      else this.moveColumn(id, to);
      return;
    }
    const order = this.preview.finish();
    if (!order) return;
    if (!cancelled && this.model.reorder(order)) this.showCommitted();
    else this.render();
    this.select(id, true);
  }

  private abortDrag(): void {
    this.drag.abort();
    this.preview.finish();
    this.columnPreview.finish();
  }

  private onClick(event: MouseEvent): void {
    if (this.drag.consumeClick()) return;
    const target = isDomElement(event.target) ? event.target : null;
    const id = this.cardAt(target)?.id;
    if (!id || !target) {
      this.finishTyping();
      this.select(null, false);
      this.board.focus();
      return;
    }
    if (target.closest(`.${TOOLBAR_CLASS}`)) this.onToolbarClick(id, target);
    else this.onCardClick(id, target);
  }

  private onToolbarClick(id: string, target: Element): void {
    const swatch = target.closest<HTMLElement>(`.${SWATCH_CLASS}`);
    if (target.closest(`.${EDIT_CLASS}`)) {
      if (this.model.typingId === id) this.selectWithoutTyping(id);
      else this.edit(id, FIELD_ON[this.sideOf(id)]);
    } else if (target.closest(`.${DELETE_CLASS}`)) {
      this.askToRemoveCard(id);
    } else if (target.closest(`.${FLIP_CLASS}`)) {
      this.flipCard(id);
    } else if (target.closest(`.${ADD_CARD_CLASS}`)) {
      this.addCard();
    } else if (target.closest(`.${ADD_GAP_CLASS}`)) {
      this.addGap();
    } else if (target.closest(`.${COLOR_BUTTON_CLASS}`)) {
      this.pickingId = this.pickingId === id ? null : id;
      this.updateClasses();
    } else if (swatch) {
      const color = cardColorNamed(swatch.dataset.fnCardColor ?? "");
      if (color) this.paint(id, color);
    }
  }

  private onCardClick(id: string, target: Element): void {
    this.pickingId = null;
    this.updateClasses();
    if (this.model.typingId === id && target.matches("textarea")) return;
    if (this.options.mobile) {
      this.selectWithoutTyping(id);
      return;
    }
    this.finishTyping();
    this.selectInPlace(id);
  }

  private onDoubleClick(event: MouseEvent): void {
    const target = isDomElement(event.target) ? event.target : null;
    const id = this.cardAt(target)?.id;
    if (!id || isCardControl(target) || this.model.typingId === id) return;
    this.edit(id, FIELD_ON[this.sideOf(id)]);
  }

  private onInput(event: Event): void {
    const id = this.cardAt(event.target)?.id;
    const element = id ? this.elements.get(id) : undefined;
    if (!id || !element || this.model.typingId !== id) return;
    const title = singleLineTitle(element.title.value);
    if (title !== element.title.value) element.title.value = title;
    showTitleText(element);
    showHasDescription(element);
    if (event.target === element.title) fitTitleField(element.title);
    else fitCards([element]);
    this.model.typeInCard(id, {
      title,
      description: element.description.value,
    });
    this.options.onChange();
  }

  private onPaste(event: ClipboardEvent): void {
    const id = this.cardAt(event.target)?.id;
    const title = id ? this.elements.get(id)?.title : undefined;
    const text = event.clipboardData?.getData("text/plain");
    if (!title || event.target !== title || text === undefined) return;
    event.preventDefault();
    insertText(title, singleLineTitle(text));
  }

  private onFocusIn(event: FocusEvent): void {
    const target = event.target;
    if (!isDomElement(target)) return;
    if (target.matches(`.${CARD_CLASS}`)) {
      this.select(target.dataset.id ?? null, false);
      return;
    }
    if (target.matches(`.${HEADER_CLASS}`)) {
      this.finishTyping();
      this.select(target.dataset.id ?? null, false);
      return;
    }
    const id = this.cardAt(target)?.id;
    if (!id || this.model.typingId === id || !target.matches("textarea"))
      return;
    const focused: Field = target.matches(`.${TITLE_CLASS}`)
      ? "title"
      : "description";
    if (focused === FIELD_ON[this.sideOf(id)]) this.edit(id, focused);
  }

  private onFocusOut(event: FocusEvent): void {
    const id = this.model.typingId;
    if (id === null) return;
    const root = this.elements.get(id)?.root ?? this.columns.headerOf(id);
    const next = event.relatedTarget;
    if (isDomElement(next) && root?.contains(next)) return;
    if (!this.board.ownerDocument.hasFocus()) return;
    this.finishTyping();
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    if (this.isDragging) {
      if (event.key === "Escape") this.drag.cancel();
      return;
    }
    if (event.key === "Escape" && this.pickingId !== null) {
      event.preventDefault();
      this.pickingId = null;
      this.updateClasses();
      return;
    }
    const { typingId } = this.model;
    if (typingId !== null) this.onTypingKey(event, typingId);
    else this.onBoardKey(event);
  }

  private onTypingKey(event: KeyboardEvent, id: string): void {
    if (!this.elements.has(id)) return;
    const inTitle =
      isDomElement(event.target) && event.target.matches(`.${TITLE_CLASS}`);
    const mod = event.metaKey || event.ctrlKey;
    if (event.key === "Escape") {
      event.preventDefault();
      this.selectWithoutTyping(id);
    } else if (event.key === "Enter") {
      this.onTypingEnter(event, id, inTitle);
    } else if (event.key === "Tab" && !mod && !event.altKey) {
      event.preventDefault();
      this.flipCard(id);
    }
  }

  private onTypingEnter(
    event: KeyboardEvent,
    id: string,
    inTitle: boolean,
  ): void {
    const mod = event.metaKey || event.ctrlKey;
    if (!inTitle && !mod && (event.shiftKey || this.options.mobile)) return;
    event.preventDefault();
    const description = this.elements.get(id)?.description;
    if (!inTitle && mod && description) insertText(description, "\n");
    else this.selectWithoutTyping(id);
  }

  private selectWithoutTyping(id: string): void {
    this.finishTyping();
    this.select(id, true);
  }

  private onBoardKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey) return;
    if (!this.isBoardTarget(event.target)) return;
    const letter = event.altKey ? "" : event.key.toLowerCase();
    if (letter === "n") {
      event.preventDefault();
      if (event.shiftKey) this.addColumnBeside(this.selectedId, 1);
      else this.addCard();
      return;
    }
    if (letter === "g" && !event.shiftKey) {
      event.preventDefault();
      this.addGap();
      return;
    }
    if (letter === "f" && event.shiftKey) {
      event.preventDefault();
      this.flipAllCards();
      return;
    }
    const sizeStep = event.altKey ? undefined : SIZE_STEPS[event.key];
    if (sizeStep) {
      event.preventDefault();
      this.stepCardSize(sizeStep);
      return;
    }
    const id = this.selectedId;
    if (!id) return;
    const color = COLOR_KEYS.get(event.key);
    const direction = ARROWS[event.key];
    if (color && !event.altKey) {
      event.preventDefault();
      this.paint(id, color);
    } else if (letter === "f") {
      event.preventDefault();
      this.flipCard(id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (this.columnOf(id)) this.columns.focusName(id);
      else this.edit(id, FIELD_ON[this.sideOf(id)]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.select(null, false);
      this.board.focus();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      if (this.columnOf(id)) this.askToRemoveColumn(id);
      else this.askToRemoveCard(id);
    } else if (direction) {
      event.preventDefault();
      if (event.altKey) this.moveSelected(id, direction);
      else this.selectNext(id, direction);
    }
  }

  private selectNext(id: string, direction: Direction): void {
    const next = idToSelect(this.model.columns(), id, direction);
    if (next !== null) this.select(next, true);
  }

  private moveSelected(id: string, direction: Direction): void {
    if (this.columnOf(id)) {
      this.moveSelectedColumn(id, direction);
      return;
    }
    const columns = this.model.columns();
    const from = placeOf(columns, id);
    if (!from) return;
    const counts = columns.map(({ cards }) => cards.length);
    const to = placeToMove(counts, from, direction);
    if (to) this.moveCard(id, to);
  }

  private moveSelectedColumn(id: string, direction: Direction): void {
    if (this.layout.stacked || direction === "up" || direction === "down")
      return;
    this.moveColumn(
      id,
      this.columnIndexOf(id) + (direction === "left" ? -1 : 1),
    );
  }

  private isBoardTarget(target: EventTarget | null): boolean {
    if (!isDomElement(target)) return false;
    return (
      target === this.board ||
      target.matches(`.${CARD_CLASS}, .${HEADER_CLASS}`)
    );
  }

  private cardAt(target: EventTarget | null): PressedItem | null {
    if (!isDomElement(target)) return null;
    const element = target.closest<HTMLElement>(`.${CARD_CLASS}`);
    const id = element?.dataset.id;
    if (!element || !id || !this.board.contains(element)) return null;
    return { id, element, sideways: false };
  }

  private headerAt(target: EventTarget | null): PressedItem | null {
    if (!isDomElement(target) || this.layout.stacked) return null;
    const element = target.closest<HTMLElement>(`.${HEADER_CLASS}`);
    const id = element?.dataset.id;
    return element && id ? { id, element, sideways: true } : null;
  }
}

function colorOf(card: Card | undefined): CardColor | undefined {
  return card && card.color !== GAP_FILL ? card.color : undefined;
}

function describedCard(card: Card): string {
  if (isGap(card)) return "a gap";
  return card.title === "" ? "a card" : quoted(card.title);
}

function isBlank(card: Card): boolean {
  return card.title.trim() === "" && card.description.trim() === "";
}

function hasCards({ cards }: BoardColumn): boolean {
  return cards.some(({ item }) => !isGap(item));
}

function describedColumn(removed: BoardColumn, index: number): string {
  const { column, cards } = removed;
  const unnamed = column === null || column.name === "";
  const name = quoted(unnamed ? defaultColumnName(index) : column.name);
  return hasCards(removed) ? `${name} and its ${countedCards(cards)}` : name;
}

function quoted(name: string): string {
  return `“${name}”`;
}

function opposite(side: Side): Side {
  return side === "front" ? "back" : "front";
}

function scrolledTo(
  current: number,
  size: number,
  start: number,
  end: number,
): number {
  return clamp(current, Math.min(start, end - size), start);
}

function insertText(field: HTMLTextAreaElement, text: string): void {
  field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function prefersReducedMotion(view: Window): boolean {
  return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
