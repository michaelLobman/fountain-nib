export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Direction = "left" | "right" | "up" | "down";

export interface Place {
  readonly column: number;
  readonly index: number;
}

export interface ColumnBox extends Point {
  readonly height: number;
  readonly count: number;
  readonly cardsEnd: number;
}

export interface BoardLayout {
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly width: number;
  readonly height: number;
  readonly columns: readonly ColumnBox[];
  readonly addColumn: Point;
}

const COLUMN_WIDTH = 300;
const CARD_HEIGHT = 180;
const GAP = 20;
const ADD_CARD_HEIGHT = 44;
export const MARGIN = 20;
export const CARDS_TOP = 52;
export const ROOM_BELOW = 150;

export function layoutFor(counts: readonly number[]): BoardLayout {
  const height =
    cardsEnd(Math.max(0, ...counts)) + ADD_CARD_HEIGHT + ROOM_BELOW;
  const stepX = COLUMN_WIDTH + GAP;
  return {
    cardWidth: COLUMN_WIDTH,
    cardHeight: CARD_HEIGHT,
    width: MARGIN + (counts.length + 1) * stepX,
    height,
    columns: counts.map((count, i) => ({
      x: MARGIN + i * stepX,
      y: 0,
      height,
      count,
      cardsEnd: cardsEnd(count),
    })),
    addColumn: { x: MARGIN + counts.length * stepX, y: CARDS_TOP },
  };
}

function cardsEnd(count: number): number {
  return CARDS_TOP + count * (CARD_HEIGHT + GAP);
}

export function cardPosition(layout: BoardLayout, place: Place): Point {
  const { x, y } = layout.columns[place.column] ?? { x: 0, y: 0 };
  return { x, y: y + CARDS_TOP + place.index * (layout.cardHeight + GAP) };
}

export function placeAt(
  layout: BoardLayout,
  cardTopLeft: Point,
  from: Place,
): Place {
  const column = clamp(
    Math.round((cardTopLeft.x - MARGIN) / (layout.cardWidth + GAP)),
    0,
    layout.columns.length - 1,
  );
  const { y, count } = layout.columns[column] ?? { y: 0, count: 0 };
  const others = column === from.column ? count - 1 : count;
  const index = Math.round(
    (cardTopLeft.y - y - CARDS_TOP) / (layout.cardHeight + GAP),
  );
  return { column, index: clamp(index, 0, others) };
}

export function placeToSelect(
  counts: readonly number[],
  from: Place,
  direction: Direction,
): Place | null {
  if (direction === "up" || direction === "down") {
    return placeAlongColumn(counts, from, direction);
  }
  const step = direction === "left" ? -1 : 1;
  let column = from.column + step;
  while (counts[column] === 0) column += step;
  const count = counts[column];
  return count === undefined
    ? null
    : { column, index: Math.min(from.index, count - 1) };
}

export function placeToMove(
  counts: readonly number[],
  from: Place,
  direction: Direction,
): Place | null {
  if (direction === "up" || direction === "down") {
    return placeAlongColumn(counts, from, direction);
  }
  const column = from.column + (direction === "left" ? -1 : 1);
  const count = counts[column];
  return count === undefined
    ? null
    : { column, index: Math.min(from.index, count) };
}

function placeAlongColumn(
  counts: readonly number[],
  { column, index }: Place,
  direction: "up" | "down",
): Place | null {
  const to = index + (direction === "up" ? -1 : 1);
  return to >= 0 && to < (counts[column] ?? 0) ? { column, index: to } : null;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
