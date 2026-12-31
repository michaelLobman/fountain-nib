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

// How many rows and columns to show, empty ones included.
export interface GridSize {
  readonly rows: number;
  readonly columns: number;
}

export interface BoardLayout {
  readonly size: CardSize;
  readonly stacked: boolean;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly width: number;
  readonly height: number;
  readonly columns: readonly ColumnBox[];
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
export const ROOM_BELOW = 174;
const START_ROWS = 4;
const START_COLUMNS = 4;

export function layoutFor(
  paneWidth: number,
  shapes: ColumnShapes,
  wanted: CardSize = "normal",
  grid = gridFor(shapes),
): BoardLayout {
  const size = sizesIn(paneWidth).includes(wanted) ? wanted : "normal";
  return paneWidth < PHONE_WIDTH && size === "normal"
    ? stackedLayout(paneWidth, shapes)
    : sideBySideLayout(shapes, size, grid);
}

// A new board starts with room for a few cards. After that there's one empty row
// past the longest column and one empty column past the last card, so there's
// always somewhere to go on.
export function gridFor(shapes: ColumnShapes): GridSize {
  const longest = Math.max(0, ...shapes.map(({ length }) => length));
  const lastHasCards = shapes.at(-1)?.includes("card") ?? false;
  return {
    rows: Math.max(START_ROWS, longest + 1),
    columns: Math.max(START_COLUMNS, shapes.length + (lastHasCards ? 1 : 0)),
  };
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
  shapes: ColumnShapes,
  size: CardSize,
  grid: GridSize,
): BoardLayout {
  const card = CARD_SIZES[size];
  const count = Math.max(shapes.length, grid.columns);
  const columns = Array.from({ length: count }, (_, i) => {
    const column = shapes[i] ?? [];
    return columnBoxes(
      { x: MARGIN + i * (card.width + SPACING), y: MARGIN },
      card.width,
      column,
      grid.rows - column.length,
      () => card.height,
    );
  });
  return {
    size,
    stacked: false,
    cardWidth: card.width,
    cardHeight: card.height,
    width: MARGIN + count * (card.width + SPACING),
    height: Math.max(MARGIN, ...columns.map(({ end }) => end)) + ROOM_BELOW,
    columns,
  };
}

function stackedLayout(paneWidth: number, shapes: ColumnShapes): BoardLayout {
  const cardWidth = Math.max(0, paneWidth - 2 * PHONE_MARGIN);
  let y = PHONE_MARGIN;
  const columns = shapes.map((column) => {
    const boxes = columnBoxes(
      { x: PHONE_MARGIN, y },
      cardWidth,
      column,
      1,
      (shape) => (shape === "gap" ? PHONE_GAP_HEIGHT : PHONE_CARD_HEIGHT),
    );
    y = boxes.end;
    return boxes;
  });
  return {
    size: "normal",
    stacked: true,
    cardWidth,
    cardHeight: PHONE_CARD_HEIGHT,
    width: paneWidth,
    height: y + ROOM_BELOW,
    columns,
  };
}

function columnBoxes(
  { x, y }: Point,
  width: number,
  shapes: readonly CardShape[],
  emptyBelow: number,
  heightOf: (shape: CardShape) => number,
): ColumnBox & { readonly end: number } {
  let end = y;
  const boxFor = (shape: CardShape): Box => {
    const box = { x, y: end, width, height: heightOf(shape) };
    end += box.height + SPACING;
    return box;
  };
  const cards = shapes.map(boxFor);
  const spots = Array.from({ length: Math.max(0, emptyBelow) }, () =>
    boxFor("gap"),
  );
  return { x, y, cards, spots, end };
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
      y: column?.y ?? 0,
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

// The place nearest a dragged card. The layout must leave that card out, or
// showing it in its new place could change the answer.
export function placeAt(layout: BoardLayout, cardTopLeft: Point): Place {
  let nearest: Place = { column: 0, index: 0 };
  let shortest = Infinity;
  layout.columns.forEach((box, column) => {
    placesIn(box).forEach(({ x, y }, index) => {
      const across = layout.stacked ? 0 : cardTopLeft.x - x;
      const distance = Math.hypot(across, cardTopLeft.y - y);
      if (distance > shortest) return;
      shortest = distance;
      nearest = { column, index };
    });
  });
  return nearest;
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
