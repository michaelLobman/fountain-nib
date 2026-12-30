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
  readonly cardsEnd: number;
  readonly cards: readonly Box[];
}

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export type Box = Point & Dimensions;

export type CardShape = "card" | "gap";

type ColumnShapes = readonly (readonly CardShape[])[];

export type CardSize = "small" | "normal" | "large";

export interface BoardLayout {
  readonly size: CardSize;
  readonly stacked: boolean;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly width: number;
  readonly height: number;
  readonly columns: readonly ColumnBox[];
  readonly addColumn: Box;
}

const CARD_SIZES: Readonly<Record<CardSize, Dimensions>> = {
  small: { width: 230, height: 140 },
  normal: { width: 300, height: 180 },
  large: { width: 460, height: 276 },
};
const PHONE_CARD_HEIGHT = 140;
const PHONE_GAP_HEIGHT = 44;
const PHONE_WIDTH = 600;
const SPACING = 20;
const PHONE_MARGIN = 16;
const ADD_LINE_HEIGHT = 44;
export const MARGIN = 20;
export const HEADER_HEIGHT = 84;
export const HEADER_OVERHANG = 10;
export const CARDS_TOP = HEADER_HEIGHT + 8;
export const ROOM_BELOW = 150;

export function layoutFor(
  pane: Dimensions,
  shapes: ColumnShapes,
  wanted: CardSize = "normal",
): BoardLayout {
  const size = sizesIn(pane.width).includes(wanted) ? wanted : "normal";
  return pane.width < PHONE_WIDTH && size === "normal"
    ? stackedLayout(pane.width, shapes)
    : sideBySideLayout(pane.height, shapes, size);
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
  shapes: ColumnShapes,
  size: CardSize,
): BoardLayout {
  const card = CARD_SIZES[size];
  const stepX = card.width + SPACING;
  const columns = shapes.map((column, i) => {
    const x = MARGIN + i * stepX;
    const cards = cardBoxes({ x, y: 0 }, card.width, column, () => card.height);
    return { x, y: 0, cards, cardsEnd: endOf(cards, 0) };
  });
  const height =
    Math.max(CARDS_TOP, ...columns.map(({ cardsEnd }) => cardsEnd)) +
    ADD_LINE_HEIGHT +
    ROOM_BELOW;
  return {
    size,
    stacked: false,
    cardWidth: card.width,
    cardHeight: card.height,
    width: MARGIN + (shapes.length + 1) * stepX,
    height,
    columns: columns.map((column) => ({ ...column, height })),
    addColumn: {
      x: MARGIN + shapes.length * stepX,
      y: CARDS_TOP,
      width: card.width,
      height: Math.max(card.height, Math.round(paneHeight / 2)),
    },
  };
}

function stackedLayout(paneWidth: number, shapes: ColumnShapes): BoardLayout {
  const cardWidth = Math.max(0, paneWidth - 2 * PHONE_MARGIN);
  let end = 0;
  const columns = shapes.map((column) => {
    const corner = { x: PHONE_MARGIN, y: end };
    const cards = cardBoxes(corner, cardWidth, column, (shape) =>
      shape === "gap" ? PHONE_GAP_HEIGHT : PHONE_CARD_HEIGHT,
    );
    const cardsEnd = endOf(cards, corner.y);
    const height = cardsEnd + ADD_LINE_HEIGHT + SPACING;
    end += height;
    return { ...corner, height, cards, cardsEnd };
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

function cardBoxes(
  { x, y }: Point,
  width: number,
  shapes: readonly CardShape[],
  heightOf: (shape: CardShape) => number,
): Box[] {
  let top = y + CARDS_TOP;
  return shapes.map((shape) => {
    const box = { x, y: top, width, height: heightOf(shape) };
    top += box.height + SPACING;
    return box;
  });
}

function endOf(cards: readonly Box[], columnTop: number): number {
  const last = cards.at(-1);
  return last ? last.y + last.height + SPACING - columnTop : CARDS_TOP;
}

export function cardBox(layout: BoardLayout, place: Place): Box {
  const { cardWidth: width, cardHeight: height, columns } = layout;
  const column = columns[place.column];
  return (
    column?.cards[place.index] ?? {
      x: column?.x ?? 0,
      y: (column?.y ?? 0) + CARDS_TOP,
      width,
      height,
    }
  );
}

export function cardCenter(layout: BoardLayout, place: Place): Point {
  const { x, y, width, height } = cardBox(layout, place);
  return { x: x + width / 2, y: y + height / 2 };
}

export function cardNearest(layout: BoardLayout, point: Point): Place | null {
  let nearest: Place | null = null;
  let shortest = Infinity;
  layout.columns.forEach(({ cards }, column) => {
    for (let index = 0; index < cards.length; index++) {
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
  const { height } = cardBox(layout, from);
  const column = clamp(columnAt(layout, cardTopLeft, height), 0, newColumn);
  const { y, cards } = layout.columns[column] ?? { y: 0, cards: [] };
  const others = cards.filter(
    (_, i) => column !== from.column || i !== from.index,
  );
  return { column, index: slotNearest(others, y + CARDS_TOP, cardTopLeft.y) };
}

function slotNearest(
  others: readonly Box[],
  firstTop: number,
  top: number,
): number {
  let slotTop = firstTop;
  let nearest = 0;
  let shortest = Math.abs(top - slotTop);
  others.forEach(({ height }, i) => {
    slotTop += height + SPACING;
    const distance = Math.abs(top - slotTop);
    if (distance > shortest) return;
    shortest = distance;
    nearest = i + 1;
  });
  return nearest;
}

function columnAt(
  layout: BoardLayout,
  cardTopLeft: Point,
  height: number,
): number {
  const { stacked, cardWidth, columns, addColumn } = layout;
  if (!stacked) {
    return Math.round((cardTopLeft.x - MARGIN) / (cardWidth + SPACING));
  }
  const middle = cardTopLeft.y + height / 2;
  return [...columns, addColumn].filter(({ y }) => y <= middle).length - 1;
}

export function columnIndexAt(layout: BoardLayout, left: number): number {
  const index = Math.round((left - MARGIN) / (layout.cardWidth + SPACING));
  return clamp(index, 0, layout.columns.length - 1);
}

export function columnLineX(
  layout: BoardLayout,
  from: number,
  to: number,
): number {
  const before = to > from ? to + 1 : to;
  return MARGIN + before * (layout.cardWidth + SPACING) - SPACING / 2;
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
