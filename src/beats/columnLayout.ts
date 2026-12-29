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

export interface PaneSize {
  readonly width: number;
  readonly height: number;
}

export interface AddColumnBox extends Point {
  readonly width: number;
  readonly height: number;
}

export interface BoardLayout {
  readonly stacked: boolean;
  readonly margin: number;
  readonly gap: number;
  readonly cardsTop: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly width: number;
  readonly height: number;
  readonly columns: readonly ColumnBox[];
  readonly addColumn: AddColumnBox;
}

const COLUMN_WIDTH = 300;
const CARD_HEIGHT = 180;
const PHONE_CARD_HEIGHT = 140;
const PHONE_WIDTH = 600;
const GAP = 20;
const PHONE_MARGIN = 16;
const ADD_LINE_HEIGHT = 44;
const OVERVIEW_MARGIN = 12;
const OVERVIEW_GAP = 8;
const OVERVIEW_CARDS_TOP = 40;
const OVERVIEW_CARD_HEIGHT = 64;
const OVERVIEW_MIN_COLUMN_WIDTH = 110;
const OVERVIEW_ADD_COLUMN_WIDTH = 44;
const OVERVIEW_ADD_COLUMN_HEIGHT = 208;
export const MARGIN = 20;
export const CARDS_TOP = 52;
export const ROOM_BELOW = 150;

export function layoutFor(
  pane: PaneSize,
  counts: readonly number[],
): BoardLayout {
  return pane.width < PHONE_WIDTH
    ? stackedLayout(pane.width, counts)
    : sideBySideLayout(pane.height, counts);
}

function sideBySideLayout(
  paneHeight: number,
  counts: readonly number[],
): BoardLayout {
  const height =
    cardsEnd(Math.max(0, ...counts), CARD_HEIGHT) +
    ADD_LINE_HEIGHT +
    ROOM_BELOW;
  const stepX = COLUMN_WIDTH + GAP;
  return {
    stacked: false,
    margin: MARGIN,
    gap: GAP,
    cardsTop: CARDS_TOP,
    cardWidth: COLUMN_WIDTH,
    cardHeight: CARD_HEIGHT,
    width: MARGIN + (counts.length + 1) * stepX,
    height,
    columns: counts.map((count, i) => ({
      x: MARGIN + i * stepX,
      y: 0,
      height,
      count,
      cardsEnd: cardsEnd(count, CARD_HEIGHT),
    })),
    addColumn: {
      x: MARGIN + counts.length * stepX,
      y: CARDS_TOP,
      width: COLUMN_WIDTH,
      height: Math.max(CARD_HEIGHT, Math.round(paneHeight / 2)),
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
    stacked: true,
    margin: PHONE_MARGIN,
    gap: GAP,
    cardsTop: CARDS_TOP,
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

export function overviewColumnWidth(paneWidth: number, count: number): number {
  const forColumns =
    paneWidth - 2 * OVERVIEW_MARGIN - OVERVIEW_ADD_COLUMN_WIDTH;
  const fitted = forColumns / count - OVERVIEW_GAP;
  return Math.max(OVERVIEW_MIN_COLUMN_WIDTH, Math.floor(fitted));
}

export function overviewLayout(
  columnWidth: number,
  counts: readonly number[],
): BoardLayout {
  const stepX = columnWidth + OVERVIEW_GAP;
  const endOf = (count: number): number =>
    OVERVIEW_CARDS_TOP + count * (OVERVIEW_CARD_HEIGHT + OVERVIEW_GAP);
  const height = endOf(Math.max(0, ...counts)) + ROOM_BELOW;
  const columnsEnd = OVERVIEW_MARGIN + counts.length * stepX;
  return {
    stacked: false,
    margin: OVERVIEW_MARGIN,
    gap: OVERVIEW_GAP,
    cardsTop: OVERVIEW_CARDS_TOP,
    cardWidth: columnWidth,
    cardHeight: OVERVIEW_CARD_HEIGHT,
    width: columnsEnd + OVERVIEW_ADD_COLUMN_WIDTH + OVERVIEW_MARGIN,
    height,
    columns: counts.map((count, i) => ({
      x: OVERVIEW_MARGIN + i * stepX,
      y: 0,
      height,
      count,
      cardsEnd: endOf(count),
    })),
    addColumn: {
      x: columnsEnd,
      y: OVERVIEW_CARDS_TOP,
      width: OVERVIEW_ADD_COLUMN_WIDTH,
      height: OVERVIEW_ADD_COLUMN_HEIGHT,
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
    y: y + layout.cardsTop + place.index * (layout.cardHeight + layout.gap),
  };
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
    (cardTopLeft.y - y - layout.cardsTop) / (layout.cardHeight + layout.gap),
  );
  return { column, index: clamp(index, 0, others) };
}

function columnAt(layout: BoardLayout, cardTopLeft: Point): number {
  const { stacked, cardWidth, cardHeight, columns, addColumn } = layout;
  if (!stacked) {
    return Math.round(
      (cardTopLeft.x - layout.margin) / (cardWidth + layout.gap),
    );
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
