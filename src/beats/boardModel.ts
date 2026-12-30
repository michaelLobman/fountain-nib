import {
  EMPTY_CARD,
  changedCard,
  isBlank,
  isGap,
  normalizeBoard,
  sameItems,
  savedForm,
} from "./boardText";
import type { Board, BoardItem, Card, CardColor } from "./boardText";
import {
  columnsOf,
  isCardEntry,
  isTaken,
  matchEntries,
  movedTo,
  nearestMatch,
  sameEntries,
  startsUnnamed,
  withCardAt,
  withItem,
  withoutEntry,
  withIdAt,
  withNewColumn,
  canClose,
  withFirstColumnKept,
  withoutColumn,
  withoutTrailingColumns,
  withSpotAt,
  withoutTrailingSpots,
} from "./boardEntries";
import type { BoardColumn, BoardEntry, CardEntry } from "./boardEntries";
import type { Place } from "./columnLayout";
import { UndoHistory } from "./undoHistory";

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

export class BoardModel {
  private preamble = "";
  private current: readonly BoardEntry[] = [];
  private readonly history = new UndoHistory<Snapshot>();
  private typing: Typing | null = null;
  private addedId: string | null = null;
  private nextId = 0;

  get entries(): readonly BoardEntry[] {
    return this.current;
  }

  get typingId(): string | null {
    return this.typing?.id ?? null;
  }

  get canUndo(): boolean {
    return this.history.canUndo;
  }

  contents(): Board {
    return { preamble: this.preamble, items: this.items() };
  }

  cards(): CardEntry[] {
    return this.current.filter(isCardEntry);
  }

  card(id: string | null): Card | undefined {
    return this.cards().find((entry) => entry.id === id)?.item;
  }

  indexOf(id: string | null): number {
    return id === null
      ? -1
      : this.current.findIndex((entry) => entry.id === id);
  }

  columns(): BoardColumn[] {
    return this.columnsIn(this.current);
  }

  readonly columnsIn = (entries: readonly BoardEntry[]): BoardColumn[] =>
    columnsOf(entries, startsUnnamed(this.current));

  load(board: Board): void {
    this.typing = null;
    this.addedId = null;
    this.history.clear();
    this.show(board);
  }

  show(board: Board): { keptTyping: boolean } {
    const kept = this.typing ? this.keptTyping(this.typing, board.items) : null;
    if (!kept) this.typing = null;
    const typing = this.typing;
    const itemsUnchanged = sameItems(
      this.items(),
      kept ? withTypedItem(board.items, kept) : board.items,
    );
    const old = this.preamble;
    const carry = (snapshot: Snapshot): Snapshot =>
      withPreamble(snapshot, old, board.preamble);
    if (itemsUnchanged) this.history.update(carry);
    else this.history.clear();
    this.preamble = board.preamble;
    this.current = this.matched(board.items);
    if (kept) {
      this.current = withIdAt(this.current, kept.index, kept.id, () =>
        this.newId(),
      );
      this.typing =
        itemsUnchanged && typing
          ? { ...typing, before: carry(typing.before) }
          : { id: kept.id, before: this.snapshot(), saved: [] };
      this.current = withItem(this.current, kept.id, kept.item);
    }
    return { keptTyping: kept !== null };
  }

  markSaved(): void {
    if (!this.typing) return;
    const typed = this.current[this.indexOf(this.typing.id)]?.item;
    if (!typed) return;
    const latest = this.typing.saved.at(-1);
    this.typing = {
      ...this.typing,
      saved: [...(latest ? [latest] : []), savedForm(typed)],
    };
  }

  undo(): boolean {
    return this.restore(this.history.undo(this.snapshot()));
  }

  redo(): boolean {
    return this.restore(this.history.redo(this.snapshot()));
  }

  startTyping(id: string): void {
    this.typing = { id, before: this.snapshot(), saved: [] };
  }

  finishTyping(): { leftBlank: boolean } {
    const typing = this.typing;
    if (!typing) return { leftBlank: false };
    const leftBlank = this.isNewAndBlank(typing.id);
    this.typing = null;
    this.addedId = null;
    if (leftBlank) {
      this.discardNewCard(typing.id);
    } else {
      this.normalize();
      this.recordTypingStep(typing);
    }
    return { leftBlank };
  }

  typeInCard(id: string, text: Pick<Card, "title" | "description">): void {
    const card = this.card(id);
    if (!card) return;
    this.current = withItem(this.current, id, changedCard(card, text));
  }

  addCard(place: Place, color: CardColor = "sky"): string {
    const card = this.newCard(color);
    this.commit(
      withCardAt(this.current, this.columns(), place, card, () => this.newId()),
    );
    this.addedId = card.id;
    return card.id;
  }

  addCardInNewColumn(column: number, color: CardColor = "sky"): string {
    const card = this.newCard(color);
    this.commit(
      withNewColumn(this.current, this.columns(), column, [card], () =>
        this.newId(),
      ),
    );
    this.addedId = card.id;
    return card.id;
  }

  addSpot({ column: columnIndex, index }: Place): string | null {
    const column = this.columns()[columnIndex];
    if (!column?.cards.slice(index).some(isTaken)) return null;
    const id = this.newId();
    this.commit(withSpotAt(this.current, column, index, id));
    return id;
  }

  closeColumn(index: number): boolean {
    const columns = this.columns();
    const column = columns[index];
    if (!column || !canClose(columns, index)) return false;
    this.commit(withoutColumn(this.current, column));
    return true;
  }

  remove(id: string): void {
    this.commit(withoutEntry(this.current, id));
  }

  isNewAndBlank(id: string): boolean {
    const card = this.card(id);
    return id === this.addedId && card !== undefined && isBlank(card);
  }

  paint(id: string, color: CardColor): boolean {
    const card = this.card(id);
    if (!card || card.color === color) return false;
    if (this.typing) this.recordTypingStep(this.typing);
    this.addedId = null;
    this.commit(withItem(this.current, id, changedCard(card, { color })));
    if (this.typing) this.typing = { ...this.typing, before: this.snapshot() };
    return true;
  }

  isEmptySpot(id: string | null): boolean {
    const card = this.card(id);
    return card !== undefined && isGap(card);
  }

  withCardMoved(id: string, to: Place): readonly BoardEntry[] {
    return movedTo(this.current, id, to, this.columnsIn, () => this.newId());
  }

  reorder(entries: readonly BoardEntry[]): boolean {
    if (sameEntries(this.current, entries)) return false;
    this.commitAsWritten(entries);
    return true;
  }

  private items(): BoardItem[] {
    return this.current.map((entry) => entry.item);
  }

  private snapshot(): Snapshot {
    return { preamble: this.preamble, entries: this.current };
  }

  private discardNewCard(id: string): void {
    if (this.restore(this.history.takeLast())) return;
    this.current = this.tidied(withoutEntry(this.current, id));
  }

  private newCard(color: CardColor): CardEntry {
    return { id: this.newId(), item: { ...EMPTY_CARD, color } };
  }

  private tidied(next: readonly BoardEntry[]): readonly BoardEntry[] {
    const trimmed = withoutTrailingSpots(next);
    return withoutTrailingColumns(
      withFirstColumnKept(this.current, trimmed, () => this.newId()),
    );
  }

  private commit(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.current = this.tidied(next);
  }

  private commitAsWritten(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.current = this.tidied(next);
    this.normalize();
  }

  private restore(snapshot: Snapshot | undefined): boolean {
    if (!snapshot) return false;
    this.preamble = snapshot.preamble;
    this.current = snapshot.entries;
    return true;
  }

  private normalize(): void {
    const normalized = normalizeBoard(this.contents());
    this.preamble = normalized.preamble;
    this.current = this.matched(normalized.items);
  }

  private recordTypingStep({ before }: Typing): void {
    if (
      before.preamble !== this.preamble ||
      !sameEntries(before.entries, this.current)
    ) {
      this.history.record(before);
    }
  }

  private keptTyping(
    typing: Typing,
    items: readonly BoardItem[],
  ): KeptTyping | null {
    const position = this.indexOf(typing.id);
    const typed = this.current[position]?.item;
    const before = typing.before.entries.find(
      (entry) => entry.id === typing.id,
    )?.item;
    if (!typed) return null;
    const versions = [...(before ? [before] : []), ...typing.saved];
    const index = nearestMatch(items, versions, position);
    return index === -1 ? null : { id: typing.id, index, item: typed };
  }

  private matched(items: readonly BoardItem[]): BoardEntry[] {
    return matchEntries(this.current, items, () => this.newId());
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
