import {
  CARD_COLORS,
  EMPTY_CARD,
  cardColorNamed,
  changedCard,
  normalizeBoard,
  sameItems,
  savedForm,
  singleLineTitle,
} from "./boardText";
import type { Board, BoardItem, Card, CardColor } from "./boardText";
import {
  inserted,
  isCardEntry,
  matchEntries,
  moved,
  nearestMatch,
  sameEntries,
  withItem,
  withIdAt,
} from "./boardEntries";
import type { BoardEntry, CardEntry } from "./boardEntries";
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
import { isDomElement } from "./domElements";
import {
  ROOM_BELOW,
  boardHeight,
  cardPosition,
  gridFor,
  indexAt,
  neighborIndex,
} from "./grid";
import type { Direction, Grid, Point } from "./grid";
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
  private grid: Grid;
  private nextId = 0;
  private readonly container: HTMLElement;
  private readonly scroller: HTMLElement;
  private readonly board: HTMLElement;
  private readonly slot: HTMLElement;
  private readonly emptyHint: HTMLElement;
  private readonly flipAll: HTMLButtonElement;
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
    this.emptyHint = doc.createElement("p");
    this.emptyHint.className = "fn-board-empty";
    this.emptyHint.textContent = "Add a card with +.";
    const add = createAddButton(doc);
    this.flipAll = createFlipAllButton(doc);
    this.board.append(this.slot, this.emptyHint);
    this.scroller.append(this.board);
    container.append(this.scroller, this.flipAll, add);
    this.grid = gridFor(this.scroller.clientWidth);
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
    for (const button of [add, this.flipAll]) {
      button.addEventListener("mousedown", (event) => {
        event.preventDefault();
      });
    }
    add.addEventListener("click", () => {
      this.addCard();
    });
    this.flipAll.addEventListener("click", () => {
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

  cards(): Card[] {
    return this.cardEntries().map((entry) => entry.item);
  }

  private items(): BoardItem[] {
    return this.entries.map((entry) => entry.item);
  }

  private cardEntries(entries = this.entries): CardEntry[] {
    return entries.filter(isCardEntry);
  }

  load(board: Board): void {
    this.stopTypingForLoad();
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
    const entry = { id: this.newId(), item: EMPTY_CARD };
    const selected = this.indexOf(this.selectedId);
    const at = selected === -1 ? this.entries.length : selected + 1;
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
    this.render();
    this.options.onChange();
  }

  private removeCard(id: string): void {
    this.finishTyping();
    const index = this.cardIndexOf(id);
    const title = this.cardWithId(id)?.title;
    if (title === undefined) return;
    this.commit(this.entries.filter((entry) => entry.id !== id));
    const afterDelete = this.entries;
    const cards = this.cardEntries();
    const next = cards[Math.min(index, cards.length - 1)];
    this.select(next?.id ?? null, true);
    if (!next) this.board.focus();
    this.options.onDelete(title, () => {
      if (this.entries === afterDelete) this.undo();
    });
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

  private moveCard(id: string, to: number): void {
    this.commit(this.movedCard(this.entries, id, to));
    this.select(id, true);
  }

  private edit(id: string, field: Field): void {
    const element = this.elements.get(id);
    if (!element) return;
    if (this.typing?.id !== id) {
      this.finishTyping();
      this.typing = { id, before: this.snapshot(), saved: [] };
    }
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
    if (this.typing) this.selectWithoutTyping(this.typing.id);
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
    const normalized = normalizeBoard(this.contents());
    this.preamble = normalized.preamble;
    this.entries = this.matched(normalized.items);
    this.recordTypingStep(typing);
    this.render();
    if (element) fitCards([element]);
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
    if (!typed || !before) return null;
    const index = nearestMatch(items, [before, ...typing.saved], position);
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
      this.elements.get(id)?.root.focus({ preventScroll: true });
      this.reveal(id);
    }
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
    this.orderElements();
    if (this.selectedId !== null && !ids.has(this.selectedId)) {
      this.selectedId = null;
    }
    if (this.pickingId !== null && !ids.has(this.pickingId)) {
      this.pickingId = null;
    }
    this.updateClasses();
    this.emptyHint.hidden = cards.length > 0;
    if (cards.length === 0) this.resetEmptyBoard();
    this.flipAll.hidden = cards.length === 0;
    this.layout();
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
    const roots = this.entries.flatMap(
      ({ id }) => this.elements.get(id)?.root ?? [],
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

  private onResize(): void {
    const width = this.grid.cardWidth;
    this.layout();
    if (this.grid.cardWidth !== width) fitCards([...this.elements.values()]);
    if (!this.typing) return;
    const { id } = this.typing;
    const title = this.elements.get(id)?.title;
    if (title && this.sideOf(id) === "front") fitTitleField(title);
    this.reveal(id);
  }

  private layout(): void {
    this.grid = gridFor(this.scroller.clientWidth);
    this.placeCards();
  }

  private placeCards(): void {
    const { cardWidth, cardHeight } = this.grid;
    const dragging = this.drag.cardId;
    const shown = this.cardEntries(this.dragOrder ?? this.entries);
    setStyle(
      this.board,
      "height",
      pixels(boardHeight(this.grid, shown.length)),
    );
    shown.forEach(({ id }, index) => {
      const root = this.elements.get(id)?.root;
      if (!root) return;
      setStyle(root, "width", pixels(cardWidth));
      setStyle(root, "height", pixels(cardHeight));
      if (id === dragging) return;
      if (!this.placed.has(root)) this.placeWithoutSliding(root);
      setStyle(root, "transform", translate(cardPosition(this.grid, index)));
    });
  }

  private placeWithoutSliding(root: HTMLElement): void {
    this.placed.add(root);
    root.classList.add(PLACING_CLASS);
    root.ownerDocument.defaultView?.requestAnimationFrame(() => {
      root.classList.remove(PLACING_CLASS);
    });
  }

  private reveal(id: string | null): void {
    const index = this.cardIndexOf(id);
    if (index === -1) return;
    const { y } = cardPosition(this.grid, index);
    const top = y - this.grid.top;
    const bottom = y + this.grid.cardHeight + ROOM_BELOW;
    const lowest = Math.min(top, bottom - this.scroller.clientHeight);
    if (this.scroller.scrollTop > top) this.scroller.scrollTop = top;
    else if (this.scroller.scrollTop < lowest) this.scroller.scrollTop = lowest;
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
    this.select(id, true);
    this.slot.hidden = false;
    this.layout();
  }

  private dragTo(id: string, point: Point): void {
    const root = this.elements.get(id)?.root;
    const order = this.dragOrder;
    if (!root || !order) return;
    const cards = this.cardEntries(order);
    const from = cards.findIndex((entry) => entry.id === id);
    if (from === -1) return;
    root.style.transform = `${translate(point)} ${DRAG_TILT}`;
    const to = indexAt(this.grid, point, cards.length);
    if (to !== from) {
      this.dragOrder = this.movedCard(order, id, to);
      this.placeCards();
    }
    this.slot.style.width = pixels(this.grid.cardWidth);
    this.slot.style.height = pixels(this.grid.cardHeight);
    this.slot.style.transform = translate(cardPosition(this.grid, to));
  }

  private drop(id: string, cancelled: boolean): void {
    const order = this.dragOrder;
    this.dragOrder = null;
    this.slot.hidden = true;
    if (!order) return;
    if (!cancelled && !sameEntries(this.entries, order)) this.commit(order);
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
    this.selectWithoutTyping(id);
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
    const root = this.elements.get(this.typing.id)?.root;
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
    const { mobile } = this.options;
    if (!inTitle && !mod && (event.shiftKey || mobile)) return;
    event.preventDefault();
    const description = this.elements.get(id)?.description;
    if (!inTitle && mod && description) insertText(description, "\n");
    else if (inTitle && mobile) this.flipCard(id);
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
    const index = this.cardIndexOf(id);
    if (!id || index === -1) return;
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
      this.onArrow(index, direction, event.altKey);
    }
  }

  private onArrow(index: number, direction: Direction, move: boolean): void {
    const cards = this.cardEntries();
    const id = cards[index]?.id;
    const to = neighborIndex(index, direction, this.grid.columns, cards.length);
    if (to === null || !id) return;
    if (move) this.moveCard(id, to);
    else this.select(cards[to]?.id ?? null, true);
  }

  private movedCard(
    entries: readonly BoardEntry[],
    id: string,
    to: number,
  ): BoardEntry[] {
    const target = this.cardEntries(entries)[to]?.id;
    return moved(
      entries,
      entries.findIndex((entry) => entry.id === id),
      entries.findIndex((entry) => entry.id === target),
    );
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

  private cardIndexOf(id: string | null): number {
    return this.cardEntries().findIndex((entry) => entry.id === id);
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

function pixels(value: number): string {
  return `${String(value)}px`;
}

function prefersReducedMotion(view: Window): boolean {
  return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
