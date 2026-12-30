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

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export type AddColumnBox = Point & Dimensions;

export type CardSize = "small" | "normal" | "large";

export interface BoardLayout {
  readonly size: CardSize;
  readonly stacked: boolean;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly width: number;
  readonly height: number;
  readonly columns: readonly ColumnBox[];
  readonly addColumn: AddColumnBox;
}

const CARD_SIZES: Readonly<Record<CardSize, Dimensions>> = {
  small: { width: 230, height: 140 },
  normal: { width: 300, height: 180 },
  large: { width: 460, height: 276 },
};
const PHONE_CARD_HEIGHT = 140;
const PHONE_WIDTH = 600;
const GAP = 20;
const PHONE_MARGIN = 16;
const ADD_LINE_HEIGHT = 44;
export const MARGIN = 20;
export const CARDS_TOP = 52;
export const ROOM_BELOW = 150;

export function layoutFor(
  pane: Dimensions,
  counts: readonly number[],
  wanted: CardSize = "normal",
): BoardLayout {
  const size = sizesIn(pane.width).includes(wanted) ? wanted : "normal";
  return pane.width < PHONE_WIDTH && size === "normal"
    ? stackedLayout(pane.width, counts)
    : sideBySideLayout(pane.height, counts, size);
}

export function steppedSize(
  paneWidth: number,
  from: CardSize,
  step: 1 | -1,
): CardSize {
  const sizes = sizesIn(paneWidth);
  return sizes[sizes.indexOf(from) + step] ?? from;
}

function sizesIn(paneWidth: number): readonly CardSize[] {
  return paneWidth < PHONE_WIDTH
    ? ["small", "normal"]
    : ["small", "normal", "large"];
}

function sideBySideLayout(
  paneHeight: number,
  counts: readonly number[],
  size: CardSize,
): BoardLayout {
  const card = CARD_SIZES[size];
  const height =
    cardsEnd(Math.max(0, ...counts), card.height) +
    ADD_LINE_HEIGHT +
    ROOM_BELOW;
  const stepX = card.width + GAP;
  return {
    size,
    stacked: false,
    cardWidth: card.width,
    cardHeight: card.height,
    width: MARGIN + (counts.length + 1) * stepX,
    height,
    columns: counts.map((count, i) => ({
      x: MARGIN + i * stepX,
      y: 0,
      height,
      count,
      cardsEnd: cardsEnd(count, card.height),
    })),
    addColumn: {
      x: MARGIN + counts.length * stepX,
      y: CARDS_TOP,
      width: card.width,
      height: Math.max(card.height, Math.round(paneHeight / 2)),
    },
  };
}

function stackedLayout(
  paneWidth: number,
  counts: readonly number[],
): BoardLayout {
  const cardWidth = Math.max(0, paneWidth - 2 * PHONE_MARGIN);
  let end = 0;
  const columns = counts.map((count) => {
    const y = end;
    const cards = cardsEnd(count, PHONE_CARD_HEIGHT);
    const height = cards + ADD_LINE_HEIGHT + GAP;
    end += height;
    return { x: PHONE_MARGIN, y, height, count, cardsEnd: cards };
  });
  return {
    size: "normal",
    stacked: true,
    cardWidth,
    cardHeight: PHONE_CARD_HEIGHT,
    width: paneWidth,
    height: end + PHONE_CARD_HEIGHT + ROOM_BELOW,
    columns,
    addColumn: {
      x: PHONE_MARGIN,
      y: end,
      width: cardWidth,
      height: PHONE_CARD_HEIGHT,
    },
  };
}

function cardsEnd(count: number, cardHeight: number): number {
  return CARDS_TOP + count * (cardHeight + GAP);
}

export function cardPosition(layout: BoardLayout, place: Place): Point {
  const { x, y } = layout.columns[place.column] ?? { x: 0, y: 0 };
  return {
    x,
    y: y + CARDS_TOP + place.index * (layout.cardHeight + GAP),
  };
}

export function cardCenter(layout: BoardLayout, place: Place): Point {
  const { x, y } = cardPosition(layout, place);
  return { x: x + layout.cardWidth / 2, y: y + layout.cardHeight / 2 };
}

export function cardNearest(layout: BoardLayout, point: Point): Place | null {
  let nearest: Place | null = null;
  let shortest = Infinity;
  layout.columns.forEach(({ count }, column) => {
    for (let index = 0; index < count; index++) {
      const center = cardCenter(layout, { column, index });
      const distance = Math.hypot(center.x - point.x, center.y - point.y);
      if (distance >= shortest) continue;
      shortest = distance;
      nearest = { column, index };
    }
  });
  return nearest;
}

export function placeAt(
  layout: BoardLayout,
  cardTopLeft: Point,
  from: Place,
  newColumn: number,
): Place {
  const column = clamp(columnAt(layout, cardTopLeft), 0, newColumn);
  const { y, count } = layout.columns[column] ?? { y: 0, count: 0 };
  const others = column === from.column ? count - 1 : count;
  const index = Math.round(
    (cardTopLeft.y - y - CARDS_TOP) / (layout.cardHeight + GAP),
  );
  return { column, index: clamp(index, 0, others) };
}

function columnAt(layout: BoardLayout, cardTopLeft: Point): number {
  const { stacked, cardWidth, cardHeight, columns, addColumn } = layout;
  if (!stacked) {
    return Math.round((cardTopLeft.x - MARGIN) / (cardWidth + GAP));
  }
  const middle = cardTopLeft.y + cardHeight / 2;
  return [...columns, addColumn].filter(({ y }) => y <= middle).length - 1;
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
