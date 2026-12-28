export interface Grid {
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly columns: number;
  readonly left: number;
  readonly top: number;
  readonly stepX: number;
  readonly stepY: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

export type Direction = "left" | "right" | "up" | "down";

const MIN_CARD_WIDTH = 300;
const CARD_HEIGHT = 180;
const PHONE_CARD_HEIGHT = 140;
const PHONE_WIDTH = 600;
const GAP = 20;
const MARGIN = 20;
const PHONE_MARGIN = 16;
export const ROOM_BELOW = 150;

export function gridFor(width: number): Grid {
  if (width < PHONE_WIDTH) {
    return {
      cardWidth: Math.max(0, width - 2 * PHONE_MARGIN),
      cardHeight: PHONE_CARD_HEIGHT,
      columns: 1,
      left: PHONE_MARGIN,
      top: PHONE_MARGIN,
      stepX: 0,
      stepY: PHONE_CARD_HEIGHT + GAP,
    };
  }
  const room = width - 2 * MARGIN;
  const columns = Math.max(
    1,
    Math.floor((room + GAP) / (MIN_CARD_WIDTH + GAP)),
  );
  const cardWidth = Math.max(
    MIN_CARD_WIDTH,
    Math.floor((room - (columns - 1) * GAP) / columns),
  );
  const stepX = cardWidth + GAP;
  return {
    cardWidth,
    cardHeight: CARD_HEIGHT,
    columns,
    left: MARGIN,
    top: MARGIN,
    stepX,
    stepY: CARD_HEIGHT + GAP,
  };
}

export function cardPosition(grid: Grid, index: number): Point {
  return {
    x: grid.left + (index % grid.columns) * grid.stepX,
    y: grid.top + Math.floor(index / grid.columns) * grid.stepY,
  };
}

export function indexAt(grid: Grid, point: Point, count: number): number {
  const column =
    grid.stepX === 0
      ? 0
      : clamp(
          Math.round((point.x - grid.left) / grid.stepX),
          0,
          grid.columns - 1,
        );
  const row = Math.max(0, Math.round((point.y - grid.top) / grid.stepY));
  return clamp(row * grid.columns + column, 0, Math.max(0, count - 1));
}

export function boardHeight(grid: Grid, count: number): number {
  return grid.top + Math.ceil(count / grid.columns) * grid.stepY + ROOM_BELOW;
}

export function neighborIndex(
  index: number,
  direction: Direction,
  columns: number,
  count: number,
): number | null {
  const step = { left: -1, right: 1, up: -columns, down: columns }[direction];
  const target = index + step;
  return target >= 0 && target < count ? target : null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
