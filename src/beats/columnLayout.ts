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
  readonly cards: readonly Box[];
  readonly spots: readonly Box[];
}

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export type Box = Point & Dimensions;

export type CardShape = "card" | "gap";

type ColumnShapes = readonly (readonly CardShape[])[];

export type CardSize = "small" | "normal" | "large";

export interface HeaderDrop {
  readonly to: number;
  readonly shift: Point;
  readonly line: Box | null;
}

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
export const MARGIN = 20;
export const ROW_HEADER_LEFT = 9;
export const GRID_LEFT = 60;
const LINE_WIDTH = 4;
export const HEADER_HEIGHT = 84;
export const HEADER_OVERHANG = 10;
export const CARDS_TOP = HEADER_HEIGHT + 8;
export const ROOM_BELOW = 150;

export function layoutFor(
  pane: Dimensions,
  shapes: ColumnShapes,
  wanted: CardSize = "normal",
  rows = rowsFor(shapes),
): BoardLayout {
  const size = sizesIn(pane.width).includes(wanted) ? wanted : "normal";
  return pane.width < PHONE_WIDTH && size === "normal"
    ? stackedLayout(pane.width, shapes)
    : sideBySideLayout(pane.height, shapes, size, rows);
}

export function rowsFor(shapes: ColumnShapes): number {
  return Math.max(0, ...shapes.map(({ length }) => length)) + 1;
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
  rows: number,
): BoardLayout {
  const card = CARD_SIZES[size];
  const stepX = card.width + SPACING;
  const columns = shapes.map((column, i) => {
    const x = GRID_LEFT + i * stepX;
    const boxes = columnBoxes(
      { x, y: 0 },
      card.width,
      column,
      rows - column.length,
      () => card.height,
    );
    return { x, y: 0, ...boxes };
  });
  const height = Math.max(...columns.map(({ end }) => end), 0) + ROOM_BELOW;
  return {
    size,
    stacked: false,
    cardWidth: card.width,
    cardHeight: card.height,
    width: GRID_LEFT + (shapes.length + 1) * stepX,
    height,
    columns: columns.map(({ x, y, cards, spots }) => ({
      x,
      y,
      height,
      cards,
      spots,
    })),
    addColumn: {
      x: GRID_LEFT + shapes.length * stepX,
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
    const boxes = columnBoxes(corner, cardWidth, column, 1, (shape) =>
      shape === "gap" ? PHONE_GAP_HEIGHT : PHONE_CARD_HEIGHT,
    );
    const { cards, spots } = boxes;
    end = boxes.end;
    return { ...corner, height: end - corner.y, cards, spots };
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

function columnBoxes(
  { x, y }: Point,
  width: number,
  shapes: readonly CardShape[],
  emptyBelow: number,
  heightOf: (shape: CardShape) => number,
): Pick<ColumnBox, "cards" | "spots"> & { readonly end: number } {
  let end = y + CARDS_TOP;
  const boxFor = (shape: CardShape): Box => {
    const box = { x, y: end, width, height: heightOf(shape) };
    end += box.height + SPACING;
    return box;
  };
  const cards = shapes.map(boxFor);
  const spots = Array.from({ length: Math.max(0, emptyBelow) }, () =>
    boxFor("gap"),
  );
  return { cards, spots, end };
}

export function placesIn({ cards, spots }: ColumnBox): readonly Box[] {
  return [...cards, ...spots];
}

export function cardBox(layout: BoardLayout, place: Place): Box {
  const { cardWidth: width, cardHeight: height, columns } = layout;
  const column = columns[place.column];
  const box = column && placesIn(column)[place.index];
  return (
    box ?? {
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
  newColumn: number,
): Place {
  const column = clamp(columnAt(layout, cardTopLeft), 0, newColumn);
  return { column, index: rowNearest(rowsOf(layout, column), cardTopLeft.y) };
}

function rowsOf(layout: BoardLayout, column: number): readonly Box[] {
  const { columns, stacked } = layout;
  const box = columns[column] ?? (stacked ? undefined : columns[0]);
  return box ? placesIn(box) : [];
}

function rowNearest(rows: readonly Box[], top: number): number {
  let nearest = 0;
  let shortest = Infinity;
  rows.forEach(({ y }, i) => {
    const distance = Math.abs(top - y);
    if (distance > shortest) return;
    shortest = distance;
    nearest = i;
  });
  return nearest;
}

function columnAt(layout: BoardLayout, cardTopLeft: Point): number {
  const { stacked, cardWidth, cardHeight, columns, addColumn } = layout;
  if (!stacked) {
    return Math.round((cardTopLeft.x - GRID_LEFT) / (cardWidth + SPACING));
  }
  const middle = cardTopLeft.y + cardHeight / 2;
  return [...columns, addColumn].filter(({ y }) => y <= middle).length - 1;
}

export function columnDrop(
  layout: BoardLayout,
  from: number,
  headerTopLeft: Point,
  scrollTop: number,
): HeaderDrop {
  const { cardWidth, columns, height } = layout;
  const step = cardWidth + SPACING;
  const left = headerTopLeft.x + HEADER_OVERHANG;
  const nearest = Math.round((left - GRID_LEFT) / step);
  const to = clamp(nearest, 0, columns.length - 1);
  return {
    to,
    shift: {
      x: left - (columns[from]?.x ?? 0),
      y: headerTopLeft.y - scrollTop,
    },
    line:
      to === from
        ? null
        : {
            x: GRID_LEFT + lineOffset(from, to, step),
            y: 0,
            width: LINE_WIDTH,
            height,
          },
  };
}

export function rowTop({ cardHeight }: BoardLayout, row: number): number {
  return CARDS_TOP + row * (cardHeight + SPACING);
}

export function rowDrop(
  layout: BoardLayout,
  from: number,
  headerTopLeft: Point,
  scrollLeft: number,
  rowCount: number,
): HeaderDrop {
  const step = layout.cardHeight + SPACING;
  const nearest = Math.round((headerTopLeft.y - CARDS_TOP) / step);
  const to = clamp(nearest, 0, rowCount - 1);
  return {
    to,
    shift: {
      x: headerTopLeft.x - scrollLeft - ROW_HEADER_LEFT,
      y: headerTopLeft.y - rowTop(layout, from),
    },
    line:
      to === from
        ? null
        : {
            x: 0,
            y: CARDS_TOP + lineOffset(from, to, step),
            width: layout.width,
            height: LINE_WIDTH,
          },
  };
}

function lineOffset(from: number, to: number, step: number): number {
  const before = to > from ? to + 1 : to;
  return before * step - (SPACING + LINE_WIDTH) / 2;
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
    : { column, index: Math.min(from.index, count - 1) };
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
