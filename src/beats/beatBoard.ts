import {
  CARD_COLORS,
  EMPTY_CARD,
  NEW_COLUMN,
  cardColorNamed,
  changedCard,
  normalizeBoard,
  sameItems,
  savedForm,
  singleLineTitle,
} from "./boardText";
import type { Board, BoardItem, Card, CardColor } from "./boardText";
import {
  columnsOf,
  defaultColumnName,
  inserted,
  isCardEntry,
  matchEntries,
  movedTo,
  nearestMatch,
  placeOf,
  sameEntries,
  startsUnnamed,
  withItem,
  withoutColumn,
  withColumnName,
  withIdAt,
} from "./boardEntries";
import type { BoardColumn, BoardEntry, CardEntry } from "./boardEntries";
import {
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
import { CardDrag } from "./cardDrag";
import type { PressedCard } from "./cardDrag";
import { isDomElement, onPress, pixels } from "./domElements";
import { ColumnControls } from "./columnControls";
import {
  CARDS_TOP,
  MARGIN,
  ROOM_BELOW,
  cardPosition,
  clamp,
  layoutFor,
  placeAt,
  placeToMove,
  placeToSelect,
} from "./columnLayout";
import type { BoardLayout, Direction, Place, Point } from "./columnLayout";
import { UndoHistory } from "./undoHistory";

export interface BeatBoardOptions {
  readonly onChange: () => void;
  readonly onDelete: (title: string, undo: () => void) => void;
  readonly mobile: boolean;
}

type Field = "title" | "description";

interface Snapshot {
  readonly preamble: string;
  readonly entries: readonly BoardEntry[];
}

interface KeptTyping {
  readonly id: string;
  readonly index: number;
  readonly item: BoardItem;
}

interface Typing {
  readonly id: string;
  readonly before: Snapshot;
  readonly saved: readonly BoardItem[];
}

const SELECTED_CLASS = "fn-card-selected";
const TYPING_CLASS = "fn-card-typing";
const PICKING_CLASS = "fn-card-picking";
const DRAGGING_CLASS = "fn-card-dragging";
const PLACING_CLASS = "fn-card-placing";
const APPEAR_MS = 180;
const DRAG_TILT = "rotate(1.5deg)";
const ARROWS: Readonly<Record<string, Direction>> = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
};
const FIELD_ON: Readonly<Record<Side, Field>> = {
  front: "title",
  back: "description",
};
const COLOR_KEYS: ReadonlyMap<string, CardColor> = new Map(
  CARD_COLORS.map((color, i) => [String(i + 1), color]),
);

export class BeatBoard {
  private preamble = "";
  private entries: readonly BoardEntry[] = [];
  private readonly elements = new Map<string, CardElement>();
  private readonly placed = new WeakSet<HTMLElement>();
  private readonly history = new UndoHistory<Snapshot>();
  private selectedId: string | null = null;
  private boardSide: Side = "front";
  private flippedId: string | null = null;
  private pickingId: string | null = null;
  private typing: Typing | null = null;
  private dragOrder: readonly BoardEntry[] | null = null;
  private nextId = 0;
  private unnamedId = this.newId();
  private layout: BoardLayout = layoutFor({ width: 0, height: 0 }, []);
  private readonly container: HTMLElement;
  private readonly scroller: HTMLElement;
  private readonly board: HTMLElement;
  private readonly slot: HTMLElement;
  private readonly flipAll: HTMLButtonElement;
  private readonly columns: ColumnControls;
  private readonly drag: CardDrag;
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
    this.slot = doc.createElement("div");
    this.slot.className = "fn-board-slot";
    this.slot.hidden = true;
    const add = createAddButton(doc);
    this.flipAll = createFlipAllButton(doc);
    this.board.append(this.slot);
    this.scroller.append(this.board);
    container.append(this.scroller, this.flipAll, add);
    this.columns = new ColumnControls(this.board, {
      startNaming: (id) => {
        this.startNaming(id);
      },
      rename: (id, name) => {
        this.renameColumn(id, name);
      },
      stopNaming: () => {
        this.stopNaming();
      },
      removeColumn: (id) => {
        this.removeColumn(id);
      },
      addColumn: () => {
        this.addColumn();
      },
      addCardTo: (id) => {
        this.addCardTo(id);
      },
    });
    this.drag = new CardDrag(this.scroller, this.board, {
      cardAt: (target) => this.cardAt(target),
      isControl: isCardControl,
      canLift: (id) => this.typing?.id !== id,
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
    return this.typing !== null;
  }

  private get isDragging(): boolean {
    return this.drag.cardId !== null;
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }
  contents(): Board {
    return { preamble: this.preamble, items: this.items() };
  }

  markSaved(): void {
    if (!this.typing) return;
    const typed = this.entries[this.indexOf(this.typing.id)]?.item;
    if (!typed) return;
    const latest = this.typing.saved.at(-1);
    this.typing = {
      ...this.typing,
      saved: [...(latest ? [latest] : []), savedForm(typed)],
    };
  }

  private items(): BoardItem[] {
    return this.entries.map((entry) => entry.item);
  }

  private cardEntries(): CardEntry[] {
    return this.entries.filter(isCardEntry);
  }

  load(board: Board): void {
    this.stopTypingForLoad();
    this.history.clear();
    this.showFronts();
    this.show(board);
  }

  show(board: Board): void {
    this.abortDrag();
    const kept = this.typing ? this.keptTyping(this.typing, board.items) : null;
    if (!kept) this.stopTypingForLoad();
    const typing = this.typing;
    const itemsUnchanged = sameItems(
      this.items(),
      kept ? withTypedItem(board.items, kept) : board.items,
    );
    const carry = (snapshot: Snapshot): Snapshot =>
      withPreamble(snapshot, this.preamble, board.preamble);
    if (itemsUnchanged) this.history.update(carry);
    else this.history.clear();
    this.preamble = board.preamble;
    this.entries = this.matched(board.items);
    if (kept) {
      this.entries = withIdAt(this.entries, kept.index, kept.id, () =>
        this.newId(),
      );
      this.typing =
        itemsUnchanged && typing
          ? { ...typing, before: carry(typing.before) }
          : { id: kept.id, before: this.snapshot(), saved: [] };
      this.entries = withItem(this.entries, kept.id, kept.item);
    }
    this.render();
    if (kept) this.options.onChange();
  }

  undo(): boolean {
    return this.restore((current) => this.history.undo(current));
  }

  redo(): boolean {
    return this.restore((current) => this.history.redo(current));
  }

  private restore(take: (current: Snapshot) => Snapshot | undefined): boolean {
    if (this.isDragging || this.typing) return false;
    const restored = take(this.snapshot());
    if (!restored) return true;
    this.preamble = restored.preamble;
    this.entries = restored.entries;
    this.render();
    this.options.onChange();
    return true;
  }

  addCard(): void {
    this.finishTyping();
    const selected = this.indexOf(this.selectedId);
    this.insertCard(
      selected === -1 ? this.entries.length : selected + 1,
      this.cardWithId(this.selectedId)?.color,
    );
  }

  private addCardTo(columnId: string): void {
    this.finishTyping();
    const column = this.columnsIn(this.entries).find(
      ({ id }) => id === columnId,
    );
    this.insertCard(
      column ? column.start + column.cards.length : this.entries.length,
      column?.cards.find(({ id }) => id === this.selectedId)?.item.color,
    );
  }

  private insertCard(at: number, color = EMPTY_CARD.color): void {
    const entry = { id: this.newId(), item: { ...EMPTY_CARD, color } };
    this.commit(inserted(this.entries, at, entry));
    this.edit(entry.id, "title");
    this.appear(entry.id);
  }

  focus(): void {
    if (!this.container.contains(this.container.ownerDocument.activeElement)) {
      this.board.focus({ preventScroll: true });
    }
  }

  destroy(): void {
    this.resizeObserver.disconnect();
    this.drag.abort();
  }

  private snapshot(): Snapshot {
    return { preamble: this.preamble, entries: this.entries };
  }

  private commit(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.entries = next;
    this.showCommitted();
  }

  private commitAsWritten(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.entries = next;
    this.normalize();
    this.showCommitted();
  }

  private showCommitted(): void {
    this.render();
    this.options.onChange();
  }

  private removeCard(id: string): void {
    this.finishTyping();
    const columns = this.columnsIn(this.entries);
    const place = placeOf(columns, id);
    const title = this.cardWithId(id)?.title;
    if (!place || title === undefined) return;
    const { cards = [] } = columns[place.column] ?? {};
    const next = cards[place.index + 1] ?? cards[place.index - 1];
    this.commit(this.entries.filter((entry) => entry.id !== id));
    this.select(next?.id ?? null, true);
    if (!next) this.board.focus();
    this.announceDelete(title);
  }

  private announceDelete(title: string): void {
    const afterDelete = this.entries;
    this.options.onDelete(title, () => {
      this.finishTyping();
      if (sameEntries(this.entries, afterDelete)) this.undo();
    });
  }

  private addColumn(): void {
    this.finishTyping();
    const entry = { id: this.newId(), item: NEW_COLUMN };
    this.commit([...this.entries, entry]);
    this.columns.focusName(entry.id);
  }

  private startNaming(id: string): void {
    if (this.typing?.id === id) return;
    this.startTyping(id);
    this.select(null, false);
  }

  private startTyping(id: string): void {
    this.finishTyping();
    this.typing = { id, before: this.snapshot(), saved: [] };
  }

  private stopNaming(): void {
    this.finishTyping();
    this.board.focus({ preventScroll: true });
  }

  private renameColumn(id: string, typed: string): void {
    const name = singleLineTitle(typed);
    this.startNaming(id);
    const before = this.typing?.before.entries ?? this.entries;
    const wasThere = before.some((entry) => entry.id === id);
    this.entries =
      wasThere || name.trim() !== ""
        ? withColumnName(this.entries, id, name)
        : before;
    this.columns.show(this.columnsIn(this.entries));
    this.options.onChange();
  }

  private removeColumn(id: string): void {
    this.finishTyping();
    const columns = this.columnsIn(this.entries);
    const index = columns.findIndex((column) => column.id === id);
    const column = columns[index]?.column;
    if (!column) return;
    this.commitAsWritten(withoutColumn(this.entries, id, () => this.newId()));
    this.select(null, false);
    this.board.focus({ preventScroll: true });
    this.announceDelete(column.name || defaultColumnName(index));
  }

  private paint(id: string, color: CardColor): void {
    this.pickingId = null;
    const card = this.cardWithId(id);
    if (!card || card.color === color) {
      this.updateClasses();
      return;
    }
    if (this.typing) this.recordTypingStep(this.typing);
    this.commit(withItem(this.entries, id, changedCard(card, { color })));
    if (this.typing) this.typing = { ...this.typing, before: this.snapshot() };
  }

  private movedCard(id: string, to: Place): readonly BoardEntry[] {
    return movedTo(this.entries, id, to, this.columnsIn, () => this.newId());
  }

  private moveCard(id: string, to: Place): void {
    this.commitAsWritten(this.movedCard(id, to));
    this.select(id, true);
  }

  private edit(id: string, field: Field): void {
    const element = this.elements.get(id);
    if (!element) return;
    if (this.typing?.id !== id) this.startTyping(id);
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
    this.pickingId = null;
    if (this.typing?.id === id) {
      this.edit(id, FIELD_ON[opposite(this.sideOf(id))]);
      return;
    }
    this.flippedId = this.flippedId === id ? null : id;
    this.select(id, false);
  }

  flipAllCards(): void {
    if (this.elements.size === 0) return;
    if (this.typing) {
      if (this.elements.has(this.typing.id)) {
        this.selectWithoutTyping(this.typing.id);
      } else {
        this.stopNaming();
      }
    }
    this.pickingId = null;
    this.boardSide = opposite(this.boardSide);
    this.flippedId = null;
    this.updateClasses();
  }

  private sideOf(id: string): Side {
    return id === this.flippedId ? opposite(this.boardSide) : this.boardSide;
  }

  private finishTyping(): void {
    const typing = this.typing;
    if (!typing) return;
    this.typing = null;
    this.flippedId = null;
    const element = this.elements.get(typing.id);
    if (element) element.description.scrollTop = 0;
    this.normalize();
    this.recordTypingStep(typing);
    this.render();
    if (element) fitCards([element]);
  }

  private normalize(): void {
    const normalized = normalizeBoard(this.contents());
    this.preamble = normalized.preamble;
    this.entries = this.matched(normalized.items);
  }

  private recordTypingStep(typing: Typing): void {
    const { before } = typing;
    if (
      before.preamble !== this.preamble ||
      !sameEntries(before.entries, this.entries)
    ) {
      this.history.record(before);
    }
  }

  private keptTyping(
    typing: Typing,
    items: readonly BoardItem[],
  ): KeptTyping | null {
    const position = this.indexOf(typing.id);
    const typed = this.entries[position]?.item;
    const before = typing.before.entries.find(
      (entry) => entry.id === typing.id,
    )?.item;
    if (!typed) return null;
    const versions = [...(before ? [before] : []), ...typing.saved];
    const index = nearestMatch(items, versions, position);
    return index === -1 ? null : { id: typing.id, index, item: typed };
  }

  private stopTypingForLoad(): void {
    if (!this.typing) return;
    this.typing = null;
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
      this.focusCard(id);
      this.reveal(id);
    }
  }

  private selectInPlace(id: string): void {
    this.select(id, false);
    this.focusCard(id);
  }

  private focusCard(id: string): void {
    this.elements.get(id)?.root.focus({ preventScroll: true });
  }

  private updateClasses(): void {
    const dragging = this.drag.cardId;
    for (const [id, element] of this.elements) {
      const { classList } = element.root;
      classList.toggle(SELECTED_CLASS, id === this.selectedId);
      classList.toggle(TYPING_CLASS, id === this.typing?.id);
      classList.toggle(PICKING_CLASS, id === this.pickingId);
      classList.toggle(DRAGGING_CLASS, id === dragging);
      element.editButton.setAttribute(
        "aria-pressed",
        String(id === this.typing?.id),
      );
      showSide(element, this.sideOf(id));
    }
  }

  private render(): void {
    if (this.indexOf(this.unnamedId) !== -1) this.unnamedId = this.newId();
    const cards = this.cardEntries();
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
    if (this.selectedId !== null && !ids.has(this.selectedId)) {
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
    const roots = this.columnsIn(this.entries)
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
    const width = this.layout.cardWidth;
    this.arrange();
    if (this.layout.cardWidth !== width) fitCards([...this.elements.values()]);
    if (!this.typing) return;
    const { id } = this.typing;
    this.columns.headerOf(id)?.scrollIntoView({ block: "nearest" });
    const title = this.elements.get(id)?.title;
    if (title && this.sideOf(id) === "front") fitTitleField(title);
    this.reveal(id);
  }

  private readonly columnsIn = (
    entries: readonly BoardEntry[],
  ): BoardColumn[] =>
    columnsOf(entries, this.unnamedId, startsUnnamed(this.entries));

  private arrange(): void {
    const columns = this.columnsIn(this.dragOrder ?? this.entries);
    this.layout = layoutFor(
      { width: this.scroller.clientWidth, height: this.scroller.clientHeight },
      columns.map(({ cards }) => cards.length),
    );
    this.columns.show(columns);
    this.columns.place(columns, this.layout);
    setStyle(this.board, "width", pixels(this.layout.width));
    setStyle(this.board, "height", pixels(this.layout.height));
    columns.forEach(({ cards }, column) => {
      cards.forEach(({ id }, index) => {
        this.placeCard(id, cardPosition(this.layout, { column, index }));
      });
    });
  }

  private placeCard(id: string, position: Point): void {
    const root = this.elements.get(id)?.root;
    if (!root) return;
    setStyle(root, "width", pixels(this.layout.cardWidth));
    setStyle(root, "height", pixels(this.layout.cardHeight));
    if (id === this.drag.cardId) return;
    if (!this.placed.has(root)) this.placeWithoutSliding(root);
    setStyle(root, "transform", translate(position));
  }

  private placeWithoutSliding(root: HTMLElement): void {
    this.placed.add(root);
    root.classList.add(PLACING_CLASS);
    root.ownerDocument.defaultView?.requestAnimationFrame(() => {
      root.classList.remove(PLACING_CLASS);
    });
  }

  private reveal(id: string): void {
    const place = placeOf(this.columnsIn(this.entries), id);
    if (!place) return;
    const { x, y } = cardPosition(this.layout, place);
    const { scroller } = this;
    scroller.scrollLeft = scrolledTo(
      scroller.scrollLeft,
      scroller.clientWidth,
      x - MARGIN,
      x + this.layout.cardWidth + MARGIN,
    );
    scroller.scrollTop = scrolledTo(
      scroller.scrollTop,
      scroller.clientHeight,
      y - CARDS_TOP,
      y + this.layout.cardHeight + ROOM_BELOW,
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
    this.dragOrder = this.entries;
    this.selectInPlace(id);
    this.slot.hidden = false;
    this.arrange();
  }

  private dragTo(id: string, point: Point): void {
    const root = this.elements.get(id)?.root;
    const order = this.dragOrder;
    if (!root || !order) return;
    const from = placeOf(this.columnsIn(order), id);
    if (!from) return;
    root.style.transform = `${translate(point)} ${DRAG_TILT}`;
    const newColumn = this.columnsIn(this.entries).length;
    const to = placeAt(this.layout, point, from, newColumn);
    if (to.column !== from.column || to.index !== from.index) {
      this.dragOrder = this.movedCard(id, to);
      this.arrange();
    }
    this.slot.style.width = pixels(this.layout.cardWidth);
    this.slot.style.height = pixels(this.layout.cardHeight);
    this.slot.style.transform = translate(cardPosition(this.layout, to));
  }

  private drop(id: string, cancelled: boolean): void {
    const order = this.dragOrder;
    this.dragOrder = null;
    this.slot.hidden = true;
    if (!order) return;
    if (!cancelled && !sameEntries(this.entries, order))
      this.commitAsWritten(order);
    else this.render();
    this.select(id, true);
  }

  private abortDrag(): void {
    const dragging = this.isDragging;
    this.drag.abort();
    if (!dragging) return;
    this.dragOrder = null;
    this.slot.hidden = true;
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
      if (this.typing?.id === id) this.selectWithoutTyping(id);
      else this.edit(id, FIELD_ON[this.sideOf(id)]);
    } else if (target.closest(`.${DELETE_CLASS}`)) {
      this.removeCard(id);
    } else if (target.closest(`.${FLIP_CLASS}`)) {
      this.flipCard(id);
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
    if (this.typing?.id === id && target.matches("textarea")) return;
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
    if (!id || isCardControl(target) || this.typing?.id === id) return;
    this.edit(id, FIELD_ON[this.sideOf(id)]);
  }

  private onInput(event: Event): void {
    const id = this.cardAt(event.target)?.id;
    const element = id ? this.elements.get(id) : undefined;
    const card = this.cardWithId(id ?? null);
    if (!id || !element || !card || this.typing?.id !== id) return;
    const title = singleLineTitle(element.title.value);
    if (title !== element.title.value) element.title.value = title;
    showTitleText(element);
    showHasDescription(element);
    if (event.target === element.title) fitTitleField(element.title);
    else fitCards([element]);
    this.entries = withItem(
      this.entries,
      id,
      changedCard(card, {
        title,
        description: element.description.value,
      }),
    );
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
    const id = this.cardAt(target)?.id;
    if (!id || this.typing?.id === id || !target.matches("textarea")) return;
    const focused: Field = target.matches(`.${TITLE_CLASS}`)
      ? "title"
      : "description";
    if (focused === FIELD_ON[this.sideOf(id)]) this.edit(id, focused);
  }

  private onFocusOut(event: FocusEvent): void {
    if (!this.typing) return;
    const { id } = this.typing;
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
    if (this.typing) this.onTypingKey(event, this.typing.id);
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
    if (letter === "n" && !event.shiftKey) {
      event.preventDefault();
      this.addCard();
      return;
    }
    if (letter === "f" && event.shiftKey) {
      event.preventDefault();
      this.flipAllCards();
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
      this.edit(id, FIELD_ON[this.sideOf(id)]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.select(null, false);
      this.board.focus();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      this.removeCard(id);
    } else if (direction) {
      event.preventDefault();
      this.onArrow(id, direction, event.altKey);
    }
  }

  private onArrow(id: string, direction: Direction, move: boolean): void {
    const columns = this.columnsIn(this.entries);
    const from = placeOf(columns, id);
    if (!from) return;
    const counts = columns.map(({ cards }) => cards.length);
    const to = move
      ? placeToMove(counts, from, direction)
      : placeToSelect(counts, from, direction);
    if (!to) return;
    if (move) this.moveCard(id, to);
    else this.select(columns[to.column]?.cards[to.index]?.id ?? null, true);
  }

  private isBoardTarget(target: EventTarget | null): boolean {
    if (!isDomElement(target)) return false;
    return target === this.board || target.matches(`.${CARD_CLASS}`);
  }

  private cardAt(target: EventTarget | null): PressedCard | null {
    if (!isDomElement(target)) return null;
    const element = target.closest<HTMLElement>(`.${CARD_CLASS}`);
    const id = element?.dataset.id;
    if (!element || !id || !this.board.contains(element)) return null;
    return { id, element };
  }

  private indexOf(id: string | null): number {
    return id === null
      ? -1
      : this.entries.findIndex((entry) => entry.id === id);
  }

  private cardWithId(id: string | null): Card | undefined {
    return this.cardEntries().find((entry) => entry.id === id)?.item;
  }

  private matched(items: readonly BoardItem[]): BoardEntry[] {
    return matchEntries(this.entries, items, () => this.newId());
  }

  private newId(): string {
    this.nextId += 1;
    return `item-${String(this.nextId)}`;
  }
}

function withTypedItem(
  items: readonly BoardItem[],
  kept: KeptTyping,
): BoardItem[] {
  return items.map((item, i) => (i === kept.index ? kept.item : item));
}

function withPreamble(
  snapshot: Snapshot,
  old: string,
  preamble: string,
): Snapshot {
  return snapshot.preamble === old ? { ...snapshot, preamble } : snapshot;
}

function opposite(side: Side): Side {
  return side === "front" ? "back" : "front";
}

function translate({ x, y }: Point): string {
  return `translate(${String(x)}px, ${String(y)}px)`;
}

function scrolledTo(
  current: number,
  size: number,
  start: number,
  end: number,
): number {
  return clamp(current, Math.min(start, end - size), start);
}

function setStyle(
  element: HTMLElement,
  property: "width" | "height" | "transform",
  value: string,
): void {
  if (element.style[property] !== value) element.style[property] = value;
}

function insertText(field: HTMLTextAreaElement, text: string): void {
  field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function prefersReducedMotion(view: Window): boolean {
  return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
