import {
  EMPTY_SPOT,
  NEW_COLUMN,
  isCard,
  isColumn,
  isGap,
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
  readonly id: string | null;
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
  showUnnamed = startsUnnamed(entries),
): BoardColumn[] {
  const starts: Omit<BoardColumn, "cards">[] = entries.flatMap(
    ({ id, item }, i) =>
      isColumn(item) ? [{ id, column: item, start: i + 1 }] : [],
  );
  if (showUnnamed) starts.unshift({ id: null, column: null, start: 0 });
  return starts.map((own, i) => ({
    ...own,
    cards: entries.slice(own.start, starts[i + 1]?.start).filter(isCardEntry),
  }));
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
  const place = placeOf(columns, from);
  if (!place) return null;
  const counts = columns.map(({ cards }) => cards.length);
  const to = placeToSelect(counts, place, direction);
  return to && (columns[to.column]?.cards[to.index]?.id ?? null);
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

// Past the last column, the card starts a new one, and any skipped stay empty.
export function withCardAt(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  place: Place,
  card: CardEntry,
  newId: () => string,
): BoardEntry[] {
  const column = columns[place.column];
  return column
    ? withCardsIn(
        entries,
        column,
        cardsWith(column.cards, place.index, card, newId),
      )
    : withNewColumn(
        entries,
        columns,
        place.column,
        cardsWith([], place.index, card, newId),
        newId,
      );
}

export function withNewColumn(
  entries: readonly BoardEntry[],
  columns: readonly BoardColumn[],
  index: number,
  cards: readonly CardEntry[],
  newId: () => string,
): BoardEntry[] {
  const next = columns[index];
  const at = next ? next.start - 1 : entries.length;
  const skipped = Math.max(0, index - columns.length);
  const headings = Array.from({ length: skipped + 1 }, () => ({
    id: newId(),
    item: NEW_COLUMN,
  }));
  return [...entries.slice(0, at), ...headings, ...cards, ...entries.slice(at)];
}

// Cards above the first heading are a column too. Once they're gone, it needs a
// heading of its own to stay.
export function withFirstColumnKept(
  before: readonly BoardEntry[],
  after: readonly BoardEntry[],
  newId: () => string,
): readonly BoardEntry[] {
  return startsUnnamed(before) && !startsUnnamed(after)
    ? [{ id: newId(), item: NEW_COLUMN }, ...after]
    : after;
}

// The board always shows empty columns at the end, so the note needs none.
export function withoutTrailingColumns(
  entries: readonly BoardEntry[],
): BoardEntry[] {
  const last = entries.at(-1);
  return last && isBareHeading(last.item)
    ? withoutTrailingColumns(entries.slice(0, -1))
    : [...entries];
}

function isBareHeading(item: BoardItem): boolean {
  return isColumn(item) && item.name === "" && !hasHiddenText(item);
}

export function withoutColumn(
  entries: readonly BoardEntry[],
  { id, cards }: BoardColumn,
): BoardEntry[] {
  const gone = new Set([id, ...cards.map((card) => card.id)]);
  return entries.filter((entry) => !gone.has(entry.id));
}

// The board doesn't show a column's name or the text under its heading, so a
// column with either can't be closed there.
export function canClose(
  columns: readonly BoardColumn[],
  index: number,
): boolean {
  const own = columns[index];
  return (
    own?.column != null &&
    !hasCards(own) &&
    isBareHeading(own.column) &&
    columns.slice(index + 1).some(hasCards)
  );
}

function hasHiddenText({ hidden }: Column): boolean {
  return hidden.trim() !== "";
}

function hasCards({ cards }: BoardColumn): boolean {
  return cards.some(isTaken);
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

export function withoutEntry(
  entries: readonly BoardEntry[],
  id: string,
): BoardEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

// The cards below the one that leaves move up first, so the place is one in the board
// without that card.
export function movedTo(
  entries: readonly BoardEntry[],
  id: string,
  to: Place,
  columnsIn: (entries: readonly BoardEntry[]) => readonly BoardColumn[],
  newId: () => string,
): readonly BoardEntry[] {
  const columns = columnsIn(entries);
  const from = placeOf(columns, id);
  const own = from && columns[from.column];
  const card = own?.cards.find((entry) => entry.id === id);
  if (!from || !own || !card) return entries;
  const sameColumn = to.column === from.column;
  if (sameColumn && to.index === from.index) return entries;
  const left = withoutEntry(entries, id);
  return withoutTrailingSpots(
    withCardAt(left, columnsIn(left), to, card, newId),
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

function cardsWith(
  cards: readonly CardEntry[],
  index: number,
  card: CardEntry,
  newId: () => string,
): CardEntry[] {
  const there = cards[index];
  if (there && !isTaken(there)) {
    return cards.map((entry) => (entry === there ? card : entry));
  }
  return inserted(paddedTo(cards, index, newId), index, card);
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
