import {
  CARD_COLORS,
  GAP_FILL,
  cardColorNamed,
  isBlank,
  singleLineTitle,
} from "./boardText";
import type { Board, Card, CardColor } from "./boardText";
import {
  idToSelect,
  isTaken,
  placeOf,
  sameEntries,
  shapesOf,
} from "./boardEntries";
import type { BoardColumn } from "./boardEntries";
import { BoardModel } from "./boardModel";
import {
  ADD_CARD_CLASS,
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
import { DragPreview } from "./dragPreview";
import {
  isDomElement,
  onPress,
  pixels,
  setStyle,
  translate,
} from "./domElements";
import { SAVED_SPOT_SELECTOR, SpotGrid } from "./spotGrid";
import { BoardScroll } from "./boardScroll";
import {
  cardBox,
  cardCenter,
  layoutFor,
  placeToMove,
  gridFor,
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
  // Returns what takes the offer to undo away again.
  readonly onDelete: (what: string, undo: () => void) => () => void;
  readonly onCardSize: (size: CardSize) => void;
  readonly mobile: boolean;
}

type Field = "title" | "description";

const SELECTED_CLASS = "fn-card-selected";
const TYPING_CLASS = "fn-card-typing";
const PICKING_CLASS = "fn-card-picking";
const DRAGGING_CLASS = "fn-card-dragging";
const PLACING_CLASS = "fn-card-placing";
const BOARD_DRAGGING_CLASS = "fn-board-dragging";
const BOARD_EMPTY_CLASS = "fn-board-empty";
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
  private paneHidden = true;
  private withdrawUndo: (() => void) | null = null;
  private layout: BoardLayout = layoutFor(0, []);
  private readonly container: HTMLElement;
  private readonly scroller: HTMLElement;
  private readonly scroll: BoardScroll;
  private readonly board: HTMLElement;
  private readonly flipAll: HTMLButtonElement;
  private readonly spots: SpotGrid;
  private readonly drag: ItemDrag;
  private readonly preview: DragPreview;
  private readonly resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    private readonly options: BeatBoardOptions,
  ) {
    const doc = container.ownerDocument;
    this.container = container;
    this.scroller = doc.createElement("div");
    this.scroller.className = "fn-board-scroller";
    this.scroll = new BoardScroll(this.scroller);
    this.board = doc.createElement("div");
    this.board.className = "fn-board";
    this.board.tabIndex = -1;
    this.preview = new DragPreview(this.board, this.model);
    const add = createAddButton(doc);
    this.flipAll = createFlipAllButton(doc);
    this.scroller.append(this.board);
    container.append(this.scroller, this.flipAll, add);
    this.spots = new SpotGrid(this.board, {
      fill: (place) => {
        this.fillSpot(place);
      },
      close: (id) => {
        this.finishTyping();
        if (this.model.isEmptySpot(id)) this.removeEntry(id);
      },
      closeColumn: (column) => {
        this.finishTyping();
        if (!this.model.closeColumn(column)) return;
        this.showCommitted();
        this.focusBoard();
      },
    });
    this.drag = new ItemDrag(this.scroller, this.board, {
      itemAt: (target) => this.cardAt(target),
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
    this.withdrawUndoOffer();
    if (isTyping) this.leaveField();
    this.showFronts();
    this.wantedSize = "normal";
    this.render();
  }

  show(board: Board): void {
    this.abortDrag();
    const { isTyping } = this;
    const { keptTyping } = this.model.show(board);
    if (!this.canUndo) this.withdrawUndoOffer();
    if (isTyping && !keptTyping) this.leaveField();
    this.render();
    if (keptTyping) this.changed();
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
    const { selectedId } = this;
    const selected = selectedId
      ? placeOf(this.model.columns(), selectedId)
      : null;
    const held = this.scroll.placeToHold(this.layout, selected);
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
      this.scroll.revealPlace(this.layout, held);
    }
    this.focus();
  }

  addCard(): void {
    this.finishTyping();
    this.insertCard(
      this.placeForCard(),
      colorOf(this.model.card(this.selectedId)),
    );
  }

  private fillSpot({ column, index }: Place): void {
    this.finishTyping();
    const cards = this.model.columns()[column]?.cards;
    this.insertCard(
      { column, index },
      colorOf(cards?.find(({ id }) => id === this.selectedId)?.item),
    );
  }

  private fillSpotEntry(id: string): void {
    this.finishTyping();
    const place = placeOf(this.model.columns(), id);
    if (place) this.insertCard(place);
  }

  private insertCard(place: Place, color?: CardColor): void {
    this.startNewCard(this.model.addCard(place, color));
  }

  private startNewCard(id: string): void {
    this.showCommitted();
    this.edit(id, "title");
    this.appear(id);
  }

  private addCardInNewColumn(): void {
    this.finishTyping();
    if (this.elements.size === 0) {
      this.addCard();
      return;
    }
    const { column } = this.placeBelowSelected();
    const color = colorOf(this.model.card(this.selectedId));
    this.startNewCard(this.model.addCardInNewColumn(column + 1, color));
  }

  private addSpot(): void {
    this.stopTyping();
    const id = this.model.addSpot(this.placeBelowSelected());
    if (id === null) return;
    this.showCommitted();
    this.select(id, true);
    this.appear(id);
  }

  private placeForCard(): Place {
    const spot = this.model.isEmptySpot(this.selectedId)
      ? placeOf(this.model.columns(), this.selectedId ?? "")
      : null;
    return spot ?? this.placeBelowSelected();
  }

  private placeBelowSelected(): Place {
    const columns = this.model.columns();
    const selected = placeOf(columns, this.selectedId ?? "");
    if (selected) return { ...selected, index: selected.index + 1 };
    return {
      column: columns.length - 1,
      index: columns.at(-1)?.cards.length ?? 0,
    };
  }

  private cardsUnder(headingId: string | null): BoardColumn["cards"] {
    const columns = this.model.columns();
    return columns.find(({ id }) => id === headingId)?.cards ?? [];
  }

  private isPlainCard(id: string): boolean {
    const card = this.model.card(id);
    return card !== undefined && !this.model.isEmptySpot(id);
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
    this.changed();
  }

  private changed(): void {
    this.withdrawUndoOffer();
    this.options.onChange();
  }

  private withdrawUndoOffer(): void {
    this.withdrawUndo?.();
    this.withdrawUndo = null;
  }

  private askToRemoveCard(id: string): void {
    if (this.finishTyping().leftBlank) {
      const { selectedId } = this;
      if (selectedId !== null && this.model.isEmptySpot(selectedId)) {
        this.removeEntry(selectedId);
      } else this.focusSelected();
      return;
    }
    const card = this.model.card(id);
    if (!card) return;
    if (this.model.isEmptySpot(id)) {
      this.removeEntry(id);
      return;
    }
    const remove = () => {
      this.removeCard(id);
    };
    if (isBlank(card)) remove();
    else this.confirmDelete(id, describedCard(card), remove);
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
    const card = this.model.card(id);
    if (!card) return;
    this.removeEntry(id);
    this.announceDelete(describedCard(card));
  }

  // The cards below move up, so the next one is now in this place.
  private removeEntry(id: string): void {
    const place = placeOf(this.model.columns(), id);
    const column = place && this.model.columns()[place.column];
    if (!column) return;
    this.model.remove(id);
    this.showCommitted();
    const cards = this.cardsUnder(column.id);
    this.selectedId = (cards[place.index] ?? cards.at(-1))?.id ?? null;
    this.focusSelected();
  }

  private focusSelected(): void {
    this.select(this.selectedId, true);
    if (this.selectedId === null) this.focusBoard();
  }

  private focusBoard(): void {
    this.board.focus({ preventScroll: true });
  }

  private announceDelete(what: string): void {
    const afterDelete = this.model.entries;
    this.withdrawUndo = this.options.onDelete(what, () => {
      this.finishTyping();
      if (sameEntries(this.model.entries, afterDelete)) this.undo();
    });
  }

  private startTyping(id: string): void {
    this.finishTyping();
    this.model.startTyping(id);
  }

  private paint(id: string, color: CardColor): void {
    if (!this.isPlainCard(id)) return;
    this.pickingId = null;
    if (this.model.paint(id, color)) this.showCommitted();
    else this.updateClasses();
  }

  private moveCard(id: string, to: Place): void {
    const moved = this.model.withCardMoved(id, to);
    if (this.model.reorder(moved)) this.showCommitted();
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

  private finishTyping(): { leftBlank: boolean } {
    const { typingId } = this.model;
    if (typingId === null) return { leftBlank: false };
    this.flippedId = null;
    const element = this.elements.get(typingId);
    if (element) element.description.scrollTop = 0;
    const columns = this.model.columns();
    const place = placeOf(columns, typingId);
    const { leftBlank } = this.model.finishTyping();
    if (leftBlank && place && this.selectedId === typingId) {
      const headingId = columns[place.column]?.id ?? null;
      this.selectedId = this.idLeftAt(headingId, place);
    }
    this.render();
    if (element) fitCards([element]);
    if (leftBlank) this.changed();
    return { leftBlank };
  }

  // A new card left blank is taken back, which leaves the empty spot it
  // filled, or else the card it was added below, or the column before.
  private idLeftAt(headingId: string | null, place: Place): string | null {
    const { column, index } = place;
    const cards = this.cardsUnder(headingId);
    const there = cards[index];
    const spot = there && !isTaken(there) ? there : undefined;
    const before = this.model.columns()[column - 1]?.cards.at(-1);
    return (spot ?? cards[index - 1] ?? there ?? before)?.id ?? null;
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

  private itemOf(id: string): HTMLElement | undefined {
    return this.elements.get(id)?.root ?? this.spots.spotOf(id);
  }

  private focusItem(id: string): void {
    (this.itemOf(id) ?? this.board).focus({ preventScroll: true });
  }

  private updateClasses(): void {
    const dragging = this.drag.itemId;
    for (const [id, element] of this.elements) {
      const { classList } = element.root;
      classList.toggle(SELECTED_CLASS, id === this.selectedId);
      classList.toggle(TYPING_CLASS, id === this.model.typingId);
      classList.toggle(PICKING_CLASS, id === this.pickingId);
      classList.toggle(DRAGGING_CLASS, id === dragging);
      element.editButton.setAttribute(
        "aria-pressed",
        String(id === this.model.typingId),
      );
      showSide(element, this.sideOf(id));
    }
    this.board.classList.toggle(BOARD_DRAGGING_CLASS, dragging !== null);
    this.spots.mark(this.selectedId);
  }

  private render(): void {
    const cards = this.model.cards().filter(isTaken);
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
      this.model.card(this.selectedId) === undefined
    ) {
      this.selectedId = null;
    }
    if (this.pickingId !== null && !ids.has(this.pickingId)) {
      this.pickingId = null;
    }
    if (cards.length === 0) this.resetEmptyBoard();
    this.flipAll.hidden = cards.length === 0;
    this.board.classList.toggle(BOARD_EMPTY_CLASS, cards.length === 0);
    this.arrange();
    this.updateClasses();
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
    const columns = this.model.columns();
    const roots = this.layout.columns.flatMap((_, column) =>
      this.columnElements(column, columns[column]?.cards ?? []),
    );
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

  private columnElements(
    column: number,
    cards: BoardColumn["cards"],
  ): HTMLElement[] {
    const spots = this.spots.rootsIn(column);
    const below = [...spots].filter(([row]) => row >= cards.length);
    return [
      ...cards.map(({ id }, i) => this.elements.get(id)?.root ?? spots.get(i)),
      ...below.map(([, root]) => root),
    ].filter((element) => element !== undefined);
  }

  private onResize(): void {
    this.arrange();
    const id = this.model.typingId;
    if (id === null) return;
    const title = this.elements.get(id)?.title;
    if (title && this.sideOf(id) === "front") fitTitleField(title);
    this.reveal(id);
  }

  private arrange(): void {
    const { size, cardWidth, cardHeight } = this.layout;
    const { clientWidth } = this.scroller;
    const wasHidden = this.paneHidden;
    this.paneHidden = clientWidth === 0;
    // A tab in the background has no width. Laying the board out for that would
    // lose its place, so it keeps the last one.
    if (!this.paneHidden) this.paneWidth = clientWidth;
    const columns = this.preview.columns();
    this.layout = this.layoutOf(columns);
    this.board.dataset.fnCardSize = this.layout.size;
    if (this.layout.size !== size) this.options.onCardSize(this.layout.size);
    this.spots.show(columns, this.layout);
    setStyle(this.board, "width", pixels(this.layout.width));
    setStyle(this.board, "height", pixels(this.layout.height));
    columns.forEach(({ cards }, column) => {
      cards.forEach(({ id }, index) => {
        this.placeCard(id, cardBox(this.layout, { column, index }));
      });
    });
    if (!this.isDragging) this.orderElements();
    const resized =
      this.layout.cardWidth !== cardWidth ||
      this.layout.cardHeight !== cardHeight;
    if (!this.paneHidden && (resized || wasHidden))
      fitCards([...this.elements.values()]);
  }

  // The grid keeps its size while a card is dragged.
  private layoutOf(columns: readonly BoardColumn[]): BoardLayout {
    return layoutFor(
      this.paneWidth,
      columns.map(shapesOf),
      this.wantedSize,
      gridFor(this.model.columns().map(shapesOf)),
    );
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
    if (place) this.scroll.revealPlace(this.layout, place);
  }

  private appear(id: string): void {
    const root = this.itemOf(id);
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
    this.preview.start(id);
    this.selectInPlace(id);
    this.arrange();
  }

  private dragTo(id: string, point: Point): void {
    const root = this.elements.get(id)?.root;
    if (!root) return;
    const without = this.layoutOf(this.preview.columnsWithout(id));
    if (this.preview.moveTo(id, point, without)) this.arrange();
    this.preview.show(id, root, point, this.layout);
  }

  private drop(id: string, cancelled: boolean): void {
    const order = this.preview.finish();
    if (!order) return;
    if (!cancelled && this.model.reorder(order)) this.showCommitted();
    else this.render();
    this.select(id, true);
  }

  private abortDrag(): void {
    this.drag.abort();
    this.preview.finish();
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
    if (target.closest(`.${TOOLBAR_CLASS}`)) {
      this.onToolbarClick(id, target);
    } else this.onCardClick(id, target, event.detail > 1);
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
    } else if (target.closest(`.${COLOR_BUTTON_CLASS}`)) {
      this.pickingId = this.pickingId === id ? null : id;
      this.updateClasses();
    } else if (swatch) {
      const color = cardColorNamed(swatch.dataset.fnCardColor ?? "");
      if (color) this.paint(id, color);
    }
  }

  private onCardClick(id: string, target: Element, repeated: boolean): void {
    this.pickingId = null;
    this.updateClasses();
    // Double-clicking an empty spot starts a card with the first click, and the
    // second mustn't stop the typing.
    const keepsTyping = repeated || target.matches("textarea");
    if (this.model.typingId === id && keepsTyping) return;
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
    this.changed();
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
    const spot = target.closest<HTMLElement>(SAVED_SPOT_SELECTOR);
    if (spot) {
      this.finishTyping();
      this.select(spot.dataset.id ?? null, false);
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
    const root = this.elements.get(id)?.root;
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
    if (this.finishTyping().leftBlank) this.focusSelected();
    else this.select(id, true);
  }

  private onBoardKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey) return;
    if (!this.isBoardTarget(event.target)) return;
    const letter = event.altKey ? "" : event.key.toLowerCase();
    if (letter === "n") {
      event.preventDefault();
      if (event.shiftKey) this.addCardInNewColumn();
      else this.addCard();
      return;
    }
    if (letter === "g" && !event.shiftKey) {
      event.preventDefault();
      this.addSpot();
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
    const direction = ARROWS[event.key];
    const id = this.selectedId;
    if (!id) {
      const first = this.model.cards().find(isTaken);
      if (!direction || !first) return;
      event.preventDefault();
      this.select(first.id, true);
      return;
    }
    const color = COLOR_KEYS.get(event.key);
    if (color && !event.altKey) {
      event.preventDefault();
      this.paint(id, color);
    } else if (letter === "f") {
      event.preventDefault();
      this.flipCard(id);
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (this.model.isEmptySpot(id)) this.fillSpotEntry(id);
      else this.edit(id, FIELD_ON[this.sideOf(id)]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.select(null, false);
      this.board.focus();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.askToRemoveCard(id);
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
    const columns = this.model.columns();
    const from = placeOf(columns, id);
    if (!from) return;
    const counts = this.layout.columns.map((_, i) => {
      const count = columns[i]?.cards.length ?? 0;
      return i === from.column ? count : count + 1;
    });
    const to = placeToMove(counts, from, direction);
    if (to) this.moveCard(id, to);
  }

  private isBoardTarget(target: EventTarget | null): boolean {
    if (!isDomElement(target)) return false;
    return (
      target === this.board ||
      target.matches(`.${CARD_CLASS}, ${SAVED_SPOT_SELECTOR} > *`)
    );
  }

  private cardAt(target: EventTarget | null): PressedItem | null {
    if (!isDomElement(target)) return null;
    const element = target.closest<HTMLElement>(`.${CARD_CLASS}`);
    const id = element?.dataset.id;
    if (!element || !id || !this.board.contains(element)) return null;
    return { id, element };
  }
}

function colorOf(card: Card | undefined): CardColor | undefined {
  return card && card.color !== GAP_FILL ? card.color : undefined;
}

function describedCard(card: Card): string {
  return card.title === "" ? "a card" : quoted(card.title);
}

function quoted(name: string): string {
  return `“${name}”`;
}

function opposite(side: Side): Side {
  return side === "front" ? "back" : "front";
}

function insertText(field: HTMLTextAreaElement, text: string): void {
  field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function prefersReducedMotion(view: Window): boolean {
  return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
