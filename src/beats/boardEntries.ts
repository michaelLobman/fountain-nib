import { sameCard } from "./boardText";
import type { Card } from "./boardText";

export interface BoardEntry {
  readonly id: string;
  readonly card: Card;
}

export function matchEntries(
  entries: readonly BoardEntry[],
  cards: readonly Card[],
  newId: () => string,
): BoardEntry[] {
  const matched = idsOfUnchangedCards(entries, cards);
  const taken = new Set(matched);
  return cards.map((card, i) => {
    const inPlace = entries[i]?.id;
    const id =
      matched[i] ??
      (inPlace !== undefined && !taken.has(inPlace) ? inPlace : newId());
    taken.add(id);
    return { id, card };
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
      return other?.id === entry.id && sameCard(entry.card, other.card);
    })
  );
}

export function withCard(
  entries: readonly BoardEntry[],
  id: string,
  card: Card,
): BoardEntry[] {
  return entries.map((entry) => (entry.id === id ? { id, card } : entry));
}

export function nearestMatch(
  cards: readonly Card[],
  versions: readonly Card[],
  near: number,
): number {
  let best = -1;
  cards.forEach((card, i) => {
    if (!versions.some((version) => sameCard(card, version))) return;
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
    if (i === index) return { id, card: entry.card };
    return entry.id === id ? { id: newId(), card: entry.card } : entry;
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

function idsOfUnchangedCards(
  entries: readonly BoardEntry[],
  cards: readonly Card[],
): (string | undefined)[] {
  let from = 0;
  return cards.map((card) => {
    const found = entries.findIndex(
      (entry, i) => i >= from && sameCard(entry.card, card),
    );
    if (found === -1) return undefined;
    from = found + 1;
    return entries[found]?.id;
  });
}
