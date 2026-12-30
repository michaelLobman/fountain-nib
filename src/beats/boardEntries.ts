import {
  EMPTY_SPOT,
  NEW_COLUMN,
  isCard,
  isColumn,
  isGap,
  parseBoard,
  sameItem,
} from "./boardText";
import type { BoardItem, Card, Column } from "./boardText";
import { placeToSelect } from "./columnLayout";
import type { CardShape, Direction, Place } from "./columnLayout";

export interface BoardEntry {
  readonly id: string;
  readonly item: BoardItem;
}

export interface CardEntry extends BoardEntry {
  readonly item: Card;
}

export interface BoardColumn {
  readonly id: string;
  readonly column: Column | null;
  readonly start: number;
  readonly cards: readonly CardEntry[];
}

export function isCardEntry(entry: BoardEntry): entry is CardEntry {
  return isCard(entry.item);
}

export function startsUnnamed(entries: readonly BoardEntry[]): boolean {
  const [first] = entries;
  return first === undefined || isCardEntry(first);
}

export function columnsOf(
  entries: readonly BoardEntry[],
  unnamedId: string,
  showUnnamed = startsUnnamed(entries),
): BoardColumn[] {
  const starts: Omit<BoardColumn, "cards">[] = entries.flatMap(
    ({ id, item }, i) =>
      isColumn(item) ? [{ id, column: item, start: i + 1 }] : [],
  );
  if (showUnnamed) starts.unshift({ id: unnamedId, column: null, start: 0 });
  return starts.map((own, i) => ({
    ...own,
    cards: entries.slice(own.start, starts[i + 1]?.start).filter(isCardEntry),
  }));
}

export function defaultColumnName(index: number): string {
  return `Column ${String(index + 1)}`;
}

export function countedCards(cards: readonly CardEntry[]): string {
  const count = cards.filter(isTaken).length;
  return count === 1 ? "1 card" : `${String(count)} cards`;
}

export function placeOf(
  columns: readonly BoardColumn[],
  id: string,
): Place | null {
  for (const [column, { cards }] of columns.entries()) {
    const index = cards.findIndex((entry) => entry.id === id);
    if (index !== -1) return { column, index };
  }
  return null;
}

export function idToSelect(
  columns: readonly BoardColumn[],
  from: string,
  direction: Direction,
): string | null {
  const header = columns.findIndex(({ id }) => id === from);
  if (header !== -1) return idFromHeader(columns, header, direction);
  const place = placeOf(columns, from);
  if (!place) return null;
  if (direction === "up" && place.index === 0) {
    return columns[place.column]?.id ?? null;
  }
  const counts = columns.map(({ cards }) => cards.length);
  const to = placeToSelect(counts, place, direction);
  return to && (columns[to.column]?.cards[to.index]?.id ?? null);
}

function idFromHeader(
  columns: readonly BoardColumn[],
  header: number,
  direction: Direction,
): string | null {
  if (direction === "up") return null;
  if (direction === "down") return columns[header]?.cards[0]?.id ?? null;
  return columns[header + (direction === "left" ? -1 : 1)]?.id ?? null;
}

export function shapesOf({ cards }: BoardColumn): CardShape[] {
  return cards.map(({ item }) => (isGap(item) ? "gap" : "card"));
}

export function matchEntries(
  entries: readonly BoardEntry[],
  items: readonly BoardItem[],
  newId: () => string,
): BoardEntry[] {
  const matched = idsOfUnchangedItems(entries, items);
  const taken = new Set(matched);
  return items.map((item, i) => {
    const inPlace = entries[i];
    const reusable =
      inPlace !== undefined &&
      !taken.has(inPlace.id) &&
      isColumn(inPlace.item) === isColumn(item);
    const id = matched[i] ?? (reusable ? inPlace.id : newId());
    taken.add(id);
    return { id, item };
  });
}

export function sameEntries(
  a: readonly BoardEntry[],
  b: readonly BoardEntry[],
): boolean {
  return (
    a.length === b.length &&
    a.every((entry, i) => {
      const other = b[i];
      return other?.id === entry.id && sameItem(entry.item, other.item);
    })
  );
}

export function withItem(
  entries: readonly BoardEntry[],
  id: string,
  item: BoardItem,
): BoardEntry[] {
  return entries.map((entry) => (entry.id === id ? { id, item } : entry));
}

export function nearestMatch(
  items: readonly BoardItem[],
  versions: readonly BoardItem[],
  near: number,
): number {
  let best = -1;
  items.forEach((item, i) => {
    if (!versions.some((version) => sameItem(item, version))) return;
    if (best === -1 || Math.abs(i - near) < Math.abs(best - near)) best = i;
  });
  return best;
}

export function withIdAt(
  entries: readonly BoardEntry[],
  index: number,
  id: string,
  newId: () => string,
): BoardEntry[] {
  return entries.map((entry, i) => {
    if (i === index) return { id, item: entry.item };
    return entry.id === id ? { id: newId(), item: entry.item } : entry;
  });
}

export function inserted<T>(items: readonly T[], at: number, item: T): T[] {
  return [...items.slice(0, at), item, ...items.slice(at)];
}

export function withCardAt(
  entries: readonly BoardEntry[],
  column: BoardColumn,
  index: number,
  card: CardEntry,
  newId: () => string,
): BoardEntry[] {
  const cards = cardsWith(column.cards, index, card, newId);
  return withCardsIn(entries, column, cards);
}

export function withSpotAt(
  entries: readonly BoardEntry[],
  column: BoardColumn,
  index: number,
  id: string,
): BoardEntry[] {
  const spot = { id, item: EMPTY_SPOT };
  return withCardsIn(entries, column, inserted(column.cards, index, spot));
}

export function movedTo(
  entries: readonly BoardEntry[],
  id: string,
  to: Place,
  columnsIn: (entries: readonly BoardEntry[]) => readonly BoardColumn[],
  newId: () => string,
): readonly BoardEntry[] {
  const columns = columnsIn(entries);
  const from = placeOf(columns, id);
  const card = from && columns[from.column]?.cards[from.index];
  if (!card) return entries;
  const sameColumn = to.column === from.column;
  if (sameColumn && to.index === from.index) return entries;
  const own = columns[to.column];
  if (own && sameColumn && isTaken(own.cards[to.index])) {
    const others = own.cards.filter((other) => other !== card);
    return withCardsIn(entries, own, inserted(others, to.index, card));
  }
  const left = withItem(entries, id, EMPTY_SPOT).map((entry) =>
    entry.id === id ? { id: newId(), item: entry.item } : entry,
  );
  const target = columnsIn(left)[to.column];
  return withoutTrailingSpots(
    target
      ? withCardAt(left, target, to.index, card, newId)
      : [
          ...left,
          { id: newId(), item: NEW_COLUMN },
          ...cardsWith([], to.index, card, newId),
        ],
  );
}

export function withoutTrailingSpots(
  entries: readonly BoardEntry[],
): BoardEntry[] {
  let cardBelow = false;
  return [...entries]
    .reverse()
    .filter((entry) => {
      cardBelow = isCardEntry(entry) && (cardBelow || !isGap(entry.item));
      return cardBelow || !isCardEntry(entry);
    })
    .reverse();
}

export function isTaken(entry: CardEntry | undefined): boolean {
  return entry !== undefined && !isGap(entry.item);
}

// A card put on another pushes it and those below down, only as far as the
// next empty spot, so the rows under that stay lined up.
function cardsWith(
  cards: readonly CardEntry[],
  index: number,
  card: CardEntry,
  newId: () => string,
): CardEntry[] {
  const padded = paddedTo(cards, index, newId);
  const nextSpot = padded.findIndex(
    (entry, i) => i >= index && !isTaken(entry),
  );
  const others = padded.filter((_, i) => i !== nextSpot);
  return inserted(others, index, card);
}

function withCardsIn(
  entries: readonly BoardEntry[],
  { start, cards }: BoardColumn,
  next: readonly CardEntry[],
): BoardEntry[] {
  return [
    ...entries.slice(0, start),
    ...next,
    ...entries.slice(start + cards.length),
  ];
}

export function cardsInRow(
  columns: readonly BoardColumn[],
  row: number,
): CardEntry[] {
  return columns.flatMap(({ cards }) => cards[row] ?? []);
}

export function withRowAt(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  row: number,
  newId: () => string,
): BoardEntry[] {
  return withEachColumn(entries, columns, (cards) =>
    row < cards.length
      ? inserted(cards, row, { id: newId(), item: EMPTY_SPOT })
      : cards,
  );
}

export function withoutRow(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  row: number,
): BoardEntry[] {
  return withEachColumn(entries, columns, (cards) =>
    cards.filter((_, i) => i !== row),
  );
}

export function withRowMoved(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  from: number,
  to: number,
  newId: () => string,
): BoardEntry[] {
  return withEachColumn(entries, columns, (cards) => {
    const rows = paddedTo(cards, Math.max(from, to) + 1, newId);
    const moved = rows[from];
    if (!moved) return cards;
    return inserted(
      rows.filter((card) => card !== moved),
      to,
      moved,
    );
  });
}

// Goes from the last column to the first, so each column's start still holds.
function withEachColumn(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  change: (cards: readonly CardEntry[]) => readonly CardEntry[],
): BoardEntry[] {
  return columns.reduceRight<BoardEntry[]>(
    (changed, column) => withCardsIn(changed, column, change(column.cards)),
    [...entries],
  );
}

function paddedTo(
  cards: readonly CardEntry[],
  length: number,
  newId: () => string,
): CardEntry[] {
  const missing = Math.max(0, length - cards.length);
  const spots = Array.from({ length: missing }, () => ({
    id: newId(),
    item: EMPTY_SPOT,
  }));
  return [...cards, ...spots];
}

export function withColumnAt(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  index: number,
  id: string,
): BoardEntry[] {
  const added = { id, item: NEW_COLUMN };
  const [first] = columns;
  if (first?.column === null && (index === 0 || first.cards.length === 0)) {
    const written = { id: first.id, item: NEW_COLUMN };
    const headings = index === 0 ? [added, written] : [written, added];
    return [...headings, ...entries];
  }
  const next = columns[index];
  return inserted(entries, next ? next.start - 1 : entries.length, added);
}

export function withColumnMoved(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  id: string,
  to: number,
): readonly BoardEntry[] {
  const moved = columns.find((column) => column.id === id);
  if (!moved || columns[to] === undefined || columns[to] === moved) {
    return entries;
  }
  const others = columns.filter((column) => column !== moved);
  return inserted(others, to, moved).flatMap<BoardEntry>((own, i) => {
    const heading = { id: own.id, item: own.column ?? NEW_COLUMN };
    const needsHeading = own.column !== null || i > 0;
    return needsHeading ? [heading, ...own.cards] : own.cards;
  });
}

export function withColumnName(
  entries: readonly BoardEntry[],
  id: string,
  name: string,
): BoardEntry[] {
  const item = entries.find((entry) => entry.id === id)?.item;
  if (!item) return [{ id, item: { ...NEW_COLUMN, name } }, ...entries];
  return isColumn(item)
    ? withItem(entries, id, { name, hidden: item.hidden })
    : [...entries];
}

export function withoutColumn(
  entries: readonly BoardEntry[],
  { id, cards }: BoardColumn,
  newId: () => string,
): BoardEntry[] {
  const deleted = new Set(cards.map((card) => card.id));
  return entries.flatMap((entry) => {
    if (entry.id === id) return uncoveredEntries(entry.item, newId);
    return deleted.has(entry.id) ? [] : [entry];
  });
}

function uncoveredEntries(item: BoardItem, newId: () => string): BoardEntry[] {
  return isColumn(item)
    ? parseBoard(item.hidden).items.map((own) => ({ id: newId(), item: own }))
    : [];
}

function idsOfUnchangedItems(
  entries: readonly BoardEntry[],
  items: readonly BoardItem[],
): (string | undefined)[] {
  let from = 0;
  return items.map((item) => {
    const found = entries.findIndex(
      (entry, i) => i >= from && sameItem(entry.item, item),
    );
    if (found === -1) return undefined;
    from = found + 1;
    return entries[found]?.id;
  });
}
