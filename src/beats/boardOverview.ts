import { defaultColumnName } from "./boardEntries";
import type { BoardColumn, BoardEntry } from "./boardEntries";
import type { BoardModel } from "./boardModel";
import { CardDrag } from "./cardDrag";
import type { PressedCard } from "./cardDrag";
import {
  cardPosition,
  overviewColumnWidth,
  overviewLayout,
} from "./columnLayout";
import type { BoardLayout, Point } from "./columnLayout";
import {
  createElement,
  createPlusButton,
  isDomElement,
  onPress,
  pixels,
  placeBox,
  setStyle,
  translate,
} from "./domElements";
import { DragPreview } from "./dragPreview";

export interface OverviewHost {
  readonly openCard: (id: string) => void;
  readonly addColumn: () => void;
  readonly reorder: (order: readonly BoardEntry[]) => void;
}

const CARD_CLASS = "fn-overview-card";
const UNTITLED_CLASS = "fn-overview-untitled";
const DRAGGING_CLASS = "fn-card-dragging";
const SCROLL_EDGE = 24;

export class BoardOverview {
  private readonly scroller: HTMLElement;
  private readonly board: HTMLElement;
  private readonly cards = new Map<string, HTMLElement>();
  private readonly headers: HTMLElement;
  private readonly addColumn: HTMLButtonElement;
  private readonly drag: CardDrag;
  private readonly preview: DragPreview;
  private columnWidth = 0;
  private layout: BoardLayout = overviewLayout(0, []);

  constructor(
    container: HTMLElement,
    private readonly model: BoardModel,
    private readonly host: OverviewHost,
  ) {
    const doc = container.ownerDocument;
    this.scroller = createElement(doc, "div", "fn-board-scroller fn-overview");
    this.scroller.tabIndex = -1;
    this.scroller.hidden = true;
    this.board = createElement(doc, "div", "fn-board");
    this.headers = createElement(doc, "div", "fn-overview-headers");
    this.addColumn = createPlusButton(doc, "fn-add-column", "Add column");
    onPress(this.addColumn, () => {
      this.host.addColumn();
      this.scroller.scrollLeft = this.layout.width;
      this.focus();
    });
    this.board.append(this.headers);
    this.scroller.append(this.board);
    container.append(this.scroller);
    this.preview = new DragPreview(this.board, model);
    this.drag = new CardDrag(
      this.scroller,
      this.board,
      {
        cardAt: (target) => this.cardAt(target),
        isControl: () => false,
        canLift: () => true,
        lift: (id) => {
          this.lift(id);
        },
        moveTo: (id, point) => {
          this.dragTo(id, point);
        },
        drop: (_id, cancelled) => {
          this.drop(cancelled);
        },
      },
      SCROLL_EDGE,
    );
    this.board.addEventListener("click", (event) => {
      if (this.drag.consumeClick()) return;
      const card = this.cardAt(event.target);
      if (card) this.host.openCard(card.id);
    });
  }

  get isOpen(): boolean {
    return !this.scroller.hidden;
  }

  get isDragging(): boolean {
    return this.drag.cardId !== null;
  }

  open(): void {
    this.scroller.hidden = false;
    this.render();
    this.scroller.scrollTo(0, 0);
    this.focus();
  }

  close(): void {
    this.abortDrag();
    this.scroller.hidden = true;
  }

  focus(): void {
    this.scroller.focus({ preventScroll: true });
  }

  cancelDrag(): void {
    this.drag.cancel();
  }

  abortDrag(): void {
    this.drag.abort();
    this.preview.finish();
  }

  render(): void {
    if (!this.isOpen) return;
    this.showCards();
    this.fitColumns();
    this.orderElements();
  }

  fitColumns(): void {
    if (!this.isOpen) return;
    this.columnWidth = overviewColumnWidth(
      this.scroller.clientWidth,
      this.model.columns().length,
    );
    this.arrange();
  }

  private showCards(): void {
    const entries = this.model.cards();
    const ids = new Set(entries.map(({ id }) => id));
    for (const [id, card] of this.cards) {
      if (ids.has(id)) continue;
      card.remove();
      this.cards.delete(id);
    }
    for (const { id, item } of entries) {
      const card = this.cards.get(id) ?? this.createCard(id);
      const title = item.title.trim();
      card.dataset.fnCardColor = item.color;
      card.classList.toggle(UNTITLED_CLASS, title === "");
      card.classList.toggle(DRAGGING_CLASS, id === this.drag.cardId);
      const text = card.firstElementChild;
      if (text) text.textContent = title || "Untitled";
    }
  }

  private createCard(id: string): HTMLElement {
    const doc = this.board.ownerDocument;
    const card = doc.createElement("button");
    card.type = "button";
    card.className = CARD_CLASS;
    card.dataset.id = id;
    card.append(createElement(doc, "span", "fn-overview-title"));
    this.cards.set(id, card);
    return card;
  }

  private arrange(): void {
    const columns = this.preview.columns();
    this.layout = overviewLayout(
      this.columnWidth,
      columns.map(({ cards }) => cards.length),
    );
    this.showHeaders(columns);
    placeBox(this.addColumn, this.layout.addColumn);
    setStyle(this.board, "width", pixels(this.boardWidth()));
    setStyle(this.board, "height", pixels(this.layout.height));
    columns.forEach(({ cards }, column) => {
      cards.forEach(({ id }, index) => {
        this.placeCard(id, cardPosition(this.layout, { column, index }));
      });
    });
  }

  private boardWidth(): number {
    if (!this.isDragging) return this.layout.width;
    const withNewColumn = this.model.columns().length + 1;
    return overviewLayout(
      this.columnWidth,
      Array.from({ length: withNewColumn }, () => 0),
    ).width;
  }

  private showHeaders(columns: readonly BoardColumn[]): void {
    const headers = columns.map(({ column }, i) => {
      const header = createElement(
        this.board.ownerDocument,
        "div",
        "fn-overview-header",
      );
      const name = column?.name ?? "";
      header.textContent = name === "" ? defaultColumnName(i) : name;
      header.style.left = pixels(this.layout.columns[i]?.x ?? 0);
      header.style.width = pixels(this.columnWidth);
      return header;
    });
    this.headers.replaceChildren(...headers);
  }

  private placeCard(id: string, position: Point): void {
    const card = this.cards.get(id);
    if (!card) return;
    setStyle(card, "width", pixels(this.layout.cardWidth));
    setStyle(card, "height", pixels(this.layout.cardHeight));
    if (id !== this.drag.cardId) {
      setStyle(card, "transform", translate(position));
    }
  }

  private orderElements(): void {
    this.board.append(
      ...this.model.cards().flatMap(({ id }) => this.cards.get(id) ?? []),
      this.addColumn,
    );
  }

  private lift(id: string): void {
    this.preview.start();
    this.cards.get(id)?.classList.add(DRAGGING_CLASS);
    this.arrange();
  }

  private dragTo(id: string, point: Point): void {
    const card = this.cards.get(id);
    if (!card) return;
    if (this.preview.moveTo(id, point, this.layout)) this.arrange();
    this.preview.show(card, point, this.layout);
  }

  private drop(cancelled: boolean): void {
    const order = this.preview.finish();
    if (order && !cancelled) this.host.reorder(order);
    this.render();
    this.focus();
  }

  private cardAt(target: EventTarget | null): PressedCard | null {
    if (!isDomElement(target)) return null;
    const element = target.closest<HTMLElement>(`.${CARD_CLASS}`);
    const id = element?.dataset.id;
    return element && id ? { id, element } : null;
  }
}
