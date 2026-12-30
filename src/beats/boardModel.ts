import {
  EMPTY_CARD,
  EMPTY_SPOT,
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
  withRowAt,
  withRowMoved,
  withColumnAt,
  withColumnMoved,
  withoutColumn,
  withoutRow,
  withColumnName,
  withIdAt,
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
  private unnamedId = this.newId();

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
    columnsOf(entries, this.unnamedId, startsUnnamed(this.current));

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
    this.renewUnnamedId();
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
      this.emptySpot(typing.id);
    } else {
      this.normalize();
      this.recordTypingStep(typing);
    }
    this.renewUnnamedId();
    return { leftBlank };
  }

  typeInCard(id: string, text: Pick<Card, "title" | "description">): void {
    const card = this.card(id);
    if (!card) return;
    this.current = withItem(this.current, id, changedCard(card, text));
  }

  typeColumnName(id: string, name: string): void {
    const before = this.typing?.before.entries ?? this.current;
    const wasThere = before.some((entry) => entry.id === id);
    this.current =
      wasThere || name.trim() !== ""
        ? withColumnName(this.current, id, name)
        : before;
  }

  addCard(place: Place, color: CardColor = "sky"): string | null {
    const column = this.columns()[place.column];
    if (!column) return null;
    const there = column.cards[place.index];
    const id = there && !isTaken(there) ? there.id : this.newId();
    const card = { id, item: { ...EMPTY_CARD, color } };
    this.commit(
      withCardAt(this.current, column, place.index, card, () => this.newId()),
    );
    this.addedId = id;
    return id;
  }

  addSpot({ column: columnIndex, index }: Place): string | null {
    const column = this.columns()[columnIndex];
    if (!column?.cards.slice(index).some(isTaken)) return null;
    const id = this.newId();
    this.commit(withSpotAt(this.current, column, index, id));
    return id;
  }

  addColumn(index: number): string {
    const id = this.newId();
    this.commit(withColumnAt(this.current, this.columns(), index, id));
    return id;
  }

  removeCard(id: string): void {
    this.commit(withItem(this.current, id, EMPTY_SPOT));
  }

  isNewAndBlank(id: string): boolean {
    const card = this.card(id);
    return id === this.addedId && card !== undefined && isBlank(card);
  }

  discardNewCard(id: string): void {
    this.typing = null;
    this.addedId = null;
    const before = this.history.last;
    if (this.emptySpot(id) || !before) {
      if (this.indexOf(id) !== -1) this.closeSpot(id);
      return;
    }
    this.history.forgetLast();
    this.restore(before);
  }

  closeSpot(id: string): void {
    this.commit(this.current.filter((entry) => entry.id !== id));
  }

  removeColumn(column: BoardColumn): void {
    this.commitAsWritten(
      withoutColumn(this.current, column, () => this.newId()),
    );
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

  moveColumn(id: string, to: number): boolean {
    return this.reorder(withColumnMoved(this.current, this.columns(), id, to));
  }

  addRow(row: number): void {
    this.commitAsWritten(
      withRowAt(this.current, this.columns(), row, () => this.newId()),
    );
  }

  removeRow(row: number): void {
    this.commitAsWritten(withoutRow(this.current, this.columns(), row));
  }

  moveRow(from: number, to: number): boolean {
    if (from === to) return false;
    return this.reorder(
      withRowMoved(this.current, this.columns(), from, to, () => this.newId()),
    );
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

  // Says whether the card had filled a spot, rather than pushing others down.
  private emptySpot(id: string): boolean {
    const emptied = withoutTrailingSpots(
      withItem(this.current, id, EMPTY_SPOT),
    );
    const { last } = this.history;
    const before = last && withoutTrailingSpots(last.entries);
    if (!before || !sameEntries(before, emptied)) {
      this.current = emptied;
      return false;
    }
    // These also keep the spot as it was written in the note.
    this.current = before;
    this.history.forgetLast();
    return true;
  }

  private commit(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.current = withoutTrailingSpots(next);
    this.renewUnnamedId();
  }

  private commitAsWritten(next: readonly BoardEntry[]): void {
    this.history.record(this.snapshot());
    this.current = withoutTrailingSpots(next);
    this.normalize();
    this.renewUnnamedId();
  }

  private restore(snapshot: Snapshot | undefined): boolean {
    if (!snapshot) return false;
    this.preamble = snapshot.preamble;
    this.current = snapshot.entries;
    this.renewUnnamedId();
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

  private renewUnnamedId(): void {
    if (this.indexOf(this.unnamedId) !== -1) this.unnamedId = this.newId();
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
