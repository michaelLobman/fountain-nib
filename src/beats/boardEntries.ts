import { isCard, isColumn, sameItem } from "./boardText";
import type { BoardItem, Card } from "./boardText";

export interface BoardEntry {
  readonly id: string;
  readonly item: BoardItem;
}

export interface CardEntry extends BoardEntry {
  readonly item: Card;
}

export function isCardEntry(entry: BoardEntry): entry is CardEntry {
  return isCard(entry.item);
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

export function moved<T>(items: readonly T[], from: number, to: number): T[] {
  const result = [...items];
  if (from < 0 || from >= items.length || to < 0 || to >= items.length) {
    return result;
  }
  const [item] = result.splice(from, 1);
  if (item !== undefined) result.splice(to, 0, item);
  return result;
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
