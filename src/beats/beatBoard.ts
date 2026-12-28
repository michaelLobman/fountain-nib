import {
  CARD_COLORS,
  EMPTY_CARD,
  cardColorNamed,
  changedCard,
  normalizeBoard,
  sameCards,
  savedForm,
  singleLineTitle,
} from "./boardText";
import type { Board, Card, CardColor } from "./boardText";
import {
  inserted,
  matchEntries,
  moved,
  nearestMatch,
  sameEntries,
  withCard,
  withIdAt,
} from "./boardEntries";
import type { BoardEntry } from "./boardEntries";
import {
  CARD_CLASS,
  COLOR_BUTTON_CLASS,
  DELETE_CLASS,
  PALETTE_CLASS,
  SWATCH_CLASS,
  TITLE_CLASS,
  createAddButton,
  createCardElement,
  fitCards,
  showFullTitle,
  isCardControl,
  showCard,
} from "./cardElement";
import type { CardElement } from "./cardElement";
import { CardDrag } from "./cardDrag";
import type { PressedCard } from "./cardDrag";
import { isDomElement } from "./domElements";
import {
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
  readonly enterAddsLine: boolean;
}

type Field = "title" | "description";

interface Snapshot {
  readonly preamble: string;
  readonly entries: readonly BoardEntry[];
}

interface KeptTyping {
  readonly id: string;
  readonly index: number;
  readonly card: Card;
}

interface Typing {
  readonly id: string;
  readonly before: Snapshot;
  readonly saved: readonly Card[];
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
    this.emptyHint.textContent = "Press + to add a card.";
    const add = createAddButton(doc);
    this.board.append(this.slot, this.emptyHint);
    this.scroller.append(this.board);
    container.append(this.scroller, add);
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
    add.addEventListener("mousedown", (event) => {
      event.preventDefault();
    });
    add.addEventListener("click", () => {
      this.addCard();
    });
    this.board.addEventListener("click", (event) => {
      this.onClick(event);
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
      const target = event.target;
      if (isDomElement(target) && target.matches(`.${CARD_CLASS}`)) {
        this.select(target.dataset.id ?? null, false);
      }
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
    return { preamble: this.preamble, cards: this.cards() };
  }

  markSaved(): void {
    if (!this.typing) return;
    const typed = this.entries[this.indexOf(this.typing.id)]?.card;
    if (!typed) return;
    const latest = this.typing.saved.at(-1);
    this.typing = {
      ...this.typing,
      saved: [...(latest ? [latest] : []), savedForm(typed)],
    };
  }

  cards(): Card[] {
    return this.entries.map((entry) => entry.card);
  }

  load(board: Board): void {
    this.stopTypingForLoad();
    this.show(board);
  }

  show(board: Board): void {
    this.abortDrag();
    const kept = this.typing ? this.keptTyping(this.typing, board.cards) : null;
    if (!kept) this.stopTypingForLoad();
    this.keepHistoryIfCardsMatch(board);
    this.preamble = board.preamble;
    this.entries = this.matched(board.cards);
    if (kept) {
      this.entries = withIdAt(this.entries, kept.index, kept.id, () =>
        this.newId(),
      );
      this.typing = { id: kept.id, before: this.snapshot(), saved: [] };
      this.entries = withCard(this.entries, kept.id, kept.card);
    }
    this.render();
    if (kept) this.options.onChange();
  }

  private keepHistoryIfCardsMatch(board: Board): void {
    if (this.typing || !sameCards(this.cards(), board.cards)) {
      this.history.clear();
      return;
    }
    const old = this.preamble;
    this.history.update((snapshot) =>
      snapshot.preamble === old
        ? { ...snapshot, preamble: board.preamble }
        : snapshot,
    );
  }

  undo(): boolean {
    if (this.isDragging || this.typing) return false;
    const previous = this.history.takeLast();
    if (!previous) return true;
    this.preamble = previous.preamble;
    this.entries = previous.entries;
    this.render();
    this.options.onChange();
    return true;
  }

  addCard(): void {
    this.finishTyping();
    const entry = { id: this.newId(), card: EMPTY_CARD };
    const selected = this.indexOf(this.selectedId);
    const at = selected === -1 ? this.entries.length : selected + 1;
    this.commit(inserted(this.entries, at, entry));
    this.select(entry.id, true);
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
    const index = this.indexOf(id);
    if (index === -1) return;
    this.commit(this.entries.filter((entry) => entry.id !== id));
    const next = this.entries[Math.min(index, this.entries.length - 1)];
    this.select(next?.id ?? null, true);
    if (!next) this.board.focus();
  }

  private paint(id: string, color: CardColor): void {
    this.pickingId = null;
    const entry = this.entries[this.indexOf(id)];
    if (!entry || entry.card.color === color) {
      this.updateClasses();
      return;
    }
    if (this.typing) this.recordTypingStep(this.typing);
    this.commit(withCard(this.entries, id, changedCard(entry.card, { color })));
    if (this.typing) this.typing = { ...this.typing, before: this.snapshot() };
  }

  private moveCard(from: number, to: number): void {
    const id = this.entries[from]?.id ?? null;
    this.commit(moved(this.entries, from, to));
    this.select(id, true);
  }

  private edit(id: string, field: Field): void {
    const element = this.elements.get(id);
    if (!element) return;
    if (this.typing?.id !== id) {
      this.finishTyping();
      this.typing = { id, before: this.snapshot(), saved: [] };
    }
    this.select(id, false);
    this.reveal(id);
    const area = field === "title" ? element.title : element.description;
    area.focus();
    area.setSelectionRange(area.value.length, area.value.length);
  }

  private finishTyping(): void {
    const typing = this.typing;
    if (!typing) return;
    this.typing = null;
    const element = this.elements.get(typing.id);
    if (element) element.description.scrollTop = 0;
    const normalized = normalizeBoard({
      preamble: this.preamble,
      cards: this.cards(),
    });
    this.preamble = normalized.preamble;
    this.entries = this.matched(normalized.cards);
    this.recordTypingStep(typing);
    this.render();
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
    cards: readonly Card[],
  ): KeptTyping | null {
    const position = this.indexOf(typing.id);
    const typed = this.entries[position]?.card;
    const before = typing.before.entries.find(
      (entry) => entry.id === typing.id,
    )?.card;
    if (!typed || !before) return null;
    const index = nearestMatch(cards, [before, ...typing.saved], position);
    return index === -1 ? null : { id: typing.id, index, card: typed };
  }

  private stopTypingForLoad(): void {
    if (!this.typing) return;
    this.typing = null;
    const active = this.container.ownerDocument.activeElement;
    if (isDomElement(active) && this.board.contains(active)) {
      active.blur();
      this.board.focus({ preventScroll: true });
    }
    this.selectedId = null;
  }

  private select(id: string | null, focus: boolean): void {
    if (id !== this.selectedId) this.pickingId = null;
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
    }
  }

  private render(): void {
    const ids = new Set(this.entries.map((entry) => entry.id));
    for (const [id, element] of this.elements) {
      if (ids.has(id)) continue;
      element.root.remove();
      this.elements.delete(id);
    }
    const changed: CardElement[] = [];
    for (const { id, card } of this.entries) {
      let element = this.elements.get(id);
      if (!element) {
        element = createCardElement(this.board.ownerDocument, id);
        this.board.append(element.root);
        this.elements.set(id, element);
      }
      if (showCard(element, card)) changed.push(element);
    }
    this.orderElements();
    if (this.selectedId !== null && !ids.has(this.selectedId)) {
      this.selectedId = null;
    }
    if (this.pickingId !== null && !ids.has(this.pickingId)) {
      this.pickingId = null;
    }
    this.updateClasses();
    this.emptyHint.hidden = this.entries.length > 0;
    this.layout();
    fitCards(changed);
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
    if (this.typing) this.reveal(this.typing.id);
  }

  private layout(): void {
    this.grid = gridFor(this.scroller.clientWidth);
    this.placeCards();
  }

  private placeCards(): void {
    const { cardWidth, cardHeight } = this.grid;
    const dragging = this.drag.cardId;
    const shown = this.dragOrder ?? this.entries;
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
    const index = this.indexOf(id);
    if (index === -1) return;
    const { y } = cardPosition(this.grid, index);
    const top = y - this.grid.top;
    const bottom = y + this.grid.cardHeight + this.grid.top;
    if (this.scroller.scrollTop > top) this.scroller.scrollTop = top;
    else if (this.scroller.scrollTop < bottom - this.scroller.clientHeight) {
      this.scroller.scrollTop = bottom - this.scroller.clientHeight;
    }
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
    const from = order?.findIndex((entry) => entry.id === id) ?? -1;
    if (!root || !order || from === -1) return;
    root.style.transform = `${translate(point)} ${DRAG_TILT}`;
    const to = indexAt(this.grid, point, order.length);
    if (to !== from) {
      this.dragOrder = moved(order, from, to);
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
    const swatch = target.closest<HTMLElement>(`.${SWATCH_CLASS}`);
    if (target.closest(`.${DELETE_CLASS}`)) {
      this.removeCard(id);
    } else if (target.closest(`.${COLOR_BUTTON_CLASS}`)) {
      this.pickingId = this.pickingId === id ? null : id;
      this.updateClasses();
    } else if (swatch) {
      const color = cardColorNamed(swatch.dataset.fnCardColor ?? "");
      if (color) this.paint(id, color);
    } else if (!target.closest(`.${PALETTE_CLASS}`)) {
      this.pickingId = null;
      this.updateClasses();
      if (this.typing?.id !== id) this.edit(id, this.fieldAt(id, event));
    }
  }

  private fieldAt(id: string, event: MouseEvent): Field {
    const element = this.elements.get(id);
    const card = this.entries[this.indexOf(id)]?.card;
    if (!element || !card || card.title === "") return "title";
    const titleBottom = element.title.getBoundingClientRect().bottom;
    return event.clientY > titleBottom ? "description" : "title";
  }

  private onInput(event: Event): void {
    const id = this.cardAt(event.target)?.id;
    const element = id ? this.elements.get(id) : undefined;
    const entry = this.entries[this.indexOf(id ?? null)];
    if (!id || !element || !entry || this.typing?.id !== id) return;
    const title = singleLineTitle(element.title.value);
    if (title !== element.title.value) element.title.value = title;
    showFullTitle(element);
    this.entries = withCard(
      this.entries,
      id,
      changedCard(entry.card, {
        title,
        description: element.description.value,
      }),
    );
    fitCards([element]);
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
      this.stopTyping(id);
    } else if (event.key === "Enter") {
      this.onTypingEnter(event, id, inTitle);
    } else if (event.key === "Tab" && !mod && !event.altKey) {
      event.preventDefault();
      this.edit(id, inTitle ? "description" : "title");
    }
  }

  private onTypingEnter(
    event: KeyboardEvent,
    id: string,
    inTitle: boolean,
  ): void {
    const mod = event.metaKey || event.ctrlKey;
    const { enterAddsLine } = this.options;
    if (!inTitle && !mod && (event.shiftKey || enterAddsLine)) return;
    event.preventDefault();
    const description = this.elements.get(id)?.description;
    if (!inTitle && mod && description) insertText(description, "\n");
    else if (inTitle && enterAddsLine) this.edit(id, "description");
    else this.stopTyping(id);
  }

  private stopTyping(id: string): void {
    this.finishTyping();
    this.select(id, true);
  }

  private onBoardKey(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey) return;
    if (!this.isBoardTarget(event.target)) return;
    if (event.key.toLowerCase() === "n" && !event.altKey && !event.shiftKey) {
      event.preventDefault();
      this.addCard();
      return;
    }
    const id = this.selectedId;
    const index = this.indexOf(id);
    if (!id || index === -1) return;
    const color = COLOR_KEYS.get(event.key);
    const direction = ARROWS[event.key];
    if (color && !event.altKey) {
      event.preventDefault();
      this.paint(id, color);
    } else if (event.key === "Enter") {
      event.preventDefault();
      this.edit(id, "title");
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
    const to = neighborIndex(
      index,
      direction,
      this.grid.columns,
      this.entries.length,
    );
    if (to === null) return;
    if (move) this.moveCard(index, to);
    else this.select(this.entries[to]?.id ?? null, true);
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

  private matched(cards: readonly Card[]): BoardEntry[] {
    return matchEntries(this.entries, cards, () => this.newId());
  }

  private newId(): string {
    this.nextId += 1;
    return `card-${String(this.nextId)}`;
  }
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

function insertText(
  field: HTMLInputElement | HTMLTextAreaElement,
  text: string,
): void {
  const start = field.selectionStart ?? field.value.length;
  const end = field.selectionEnd ?? start;
  field.setRangeText(text, start, end, "end");
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function pixels(value: number): string {
  return `${String(value)}px`;
}

function prefersReducedMotion(view: Window): boolean {
  return view.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
