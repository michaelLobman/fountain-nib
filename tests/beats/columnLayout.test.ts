import { describe, expect, it } from "vitest";
import {
  ROOM_BELOW,
  cardNearest,
  cardBox,
  layoutFor,
  placeAt,
  placeToMove,
  placeToSelect,
  placesIn,
  steppedSize,
} from "../../src/beats/columnLayout";
import type { CardShape, ColumnBox } from "../../src/beats/columnLayout";

function cards(...counts: number[]): CardShape[][] {
  return counts.map((count) => Array.from({ length: count }, () => "card"));
}

describe("columns side by side", () => {
  const layout = layoutFor(1000, cards(2, 0, 3));

  it("gives every column the same fixed width, 20 apart, plus an empty one", () => {
    expect(layout.cardWidth).toBe(300);
    expect(layout.columns.map(({ x }) => x)).toEqual([20, 340, 660, 980]);
    expect(layout.width).toBe(1300);
  });

  it("is as tall as its longest column, plus an empty row", () => {
    expect(layout.height).toBe(20 + 4 * 200 + ROOM_BELOW);
  });

  it("starts at 4 by 4, then grows by an empty row and column", () => {
    const grid = (...counts: number[]) => {
      const { columns } = layoutFor(1000, cards(...counts));
      return [columns.length, Math.max(...columns.map(rowsIn))];
    };
    const rowsIn = (column: ColumnBox) => placesIn(column).length;
    expect(grid(0)).toEqual([4, 4]);
    expect(grid(3, 1, 1)).toEqual([4, 4]);
    expect(grid(4, 1, 1, 1)).toEqual([5, 5]);
    expect(grid(1, 1, 1, 1, 0)).toEqual([5, 4]);
  });

  it("fills every column with empty spots, down to one row past the longest", () => {
    expect(layout.columns.map(({ spots }) => spots.map(({ y }) => y))).toEqual([
      [420, 620],
      [20, 220, 420, 620],
      [620],
      [20, 220, 420, 620],
    ]);
  });

  it("can keep its size while a card is dragged", () => {
    const pane = 1000;
    const grid = { rows: 4, columns: 3 };
    const { columns } = layoutFor(pane, cards(1, 1), "normal", grid);
    expect(columns.map(({ spots }) => spots.length)).toEqual([3, 3, 4]);
  });

  it("stacks a column's cards", () => {
    expect(cardBox(layout, { column: 0, index: 0 })).toMatchObject({
      x: 20,
      y: 20,
    });
    expect(cardBox(layout, { column: 2, index: 1 })).toMatchObject({
      x: 660,
      y: 220,
    });
  });
});

describe("columns stacked on a phone", () => {
  const layout = layoutFor(390, cards(2, 0, 1));

  it("stacks columns in a pane narrower than 600", () => {
    expect(layoutFor(599, cards(1)).stacked).toBe(true);
    expect(layoutFor(600, cards(1)).stacked).toBe(false);
  });

  it("uses full-width cards 140 high", () => {
    expect(layout).toMatchObject({ cardWidth: 358, cardHeight: 140 });
    expect(layout.width).toBe(390);
  });

  it("starts each column where the one before ends", () => {
    expect(layout.columns.map(({ y }) => y)).toEqual([16, 400, 464]);
    expect(cardBox(layout, { column: 2, index: 0 })).toMatchObject({
      x: 16,
      y: 464,
    });
    expect(layout.height).toBe(688 + ROOM_BELOW);
  });

  it("shows one thin empty spot under each column's cards", () => {
    expect(
      layout.columns.map(({ spots }) => spots.map(({ height }) => height)),
    ).toEqual([[44], [44], [44]]);
  });

  it.each([
    [
      { x: 300, y: -200 },
      { column: 0, index: 0 },
    ],
    [
      { x: 16, y: 200 },
      { column: 0, index: 1 },
    ],
    [
      { x: 16, y: 390 },
      { column: 1, index: 0 },
    ],
    [
      { x: 16, y: 460 },
      { column: 2, index: 0 },
    ],
    [
      { x: 16, y: 5000 },
      { column: 2, index: 1 },
    ],
  ])("finds the place for a card dragged to %j", (point, place) => {
    expect(placeAt(layout, point)).toEqual(place);
  });
});

describe("placeAt", () => {
  const layout = layoutFor(1000, cards(2, 0, 3));

  it.each([
    [
      { x: 30, y: 240 },
      { column: 0, index: 1 },
    ],
    [
      { x: 350, y: 700 },
      { column: 1, index: 3 },
    ],
    [
      { x: 650, y: 260 },
      { column: 2, index: 1 },
    ],
    [
      { x: 650, y: 5000 },
      { column: 2, index: 3 },
    ],
    [
      { x: 5000, y: 5000 },
      { column: 3, index: 3 },
    ],
    [
      { x: -500, y: -500 },
      { column: 0, index: 0 },
    ],
  ])("finds the nearest place to %j", (point, place) => {
    expect(placeAt(layout, point)).toEqual(place);
  });
});

const COUNTS = [3, 0, 1];
const SLOTS = [4, 4, 4];

describe("card sizes", () => {
  const WIDE = 1000;
  const PHONE = 390;

  it.each([
    ["small", 230, 140],
    ["normal", 300, 180],
    ["large", 460, 276],
  ] as const)("makes %s cards %i by %i", (size, cardWidth, cardHeight) => {
    const layout = layoutFor(WIDE, cards(2, 1), size);
    expect(layout).toMatchObject({ size, cardWidth, cardHeight });
    expect(layout.columns[1]?.x).toBe(20 + cardWidth + 20);
  });

  it("puts small cards side by side on a phone, and stacks the rest", () => {
    expect(layoutFor(PHONE, cards(1), "small")).toMatchObject({
      stacked: false,
      cardWidth: 230,
    });
    expect(layoutFor(PHONE, cards(1), "large")).toMatchObject({
      stacked: true,
      size: "normal",
    });
  });

  it.each([
    [1000, "normal", 1, "large"],
    [1000, "large", 1, "large"],
    [1000, "normal", -1, "small"],
    [1000, "small", -1, "small"],
    [390, "normal", 1, "normal"],
    [390, "normal", -1, "small"],
  ] as const)("in a pane %i wide, steps %s by %i to %s", (...args) => {
    const [width, from, step, to] = args;
    expect(steppedSize(width, from, step)).toBe(to);
  });

  it("finds the card nearest a point, and none on an empty board", () => {
    const layout = layoutFor(WIDE, cards(2, 0, 1), "small");
    expect(cardNearest(layout, { x: 400, y: 900 })).toEqual({
      column: 0,
      index: 1,
    });
    expect(cardNearest(layoutFor(WIDE, cards(0)), { x: 0, y: 0 })).toBeNull();
  });
});

describe("gaps", () => {
  const COLUMNS: CardShape[][] = [["card", "gap", "card"], ["card"]];
  const PHONE = 390;

  it("are as tall as a card side by side, so rows line up", () => {
    for (const size of ["small", "normal", "large"] as const) {
      const pane = 1000;
      expect(layoutFor(pane, COLUMNS, size)).toEqual(
        layoutFor(pane, cards(3, 1), size),
      );
    }
  });

  it("are thin strips in the stacked list", () => {
    const { columns } = layoutFor(PHONE, COLUMNS);
    expect(columns[0]?.cards.map(({ y, height }) => [y, height])).toEqual([
      [16, 140],
      [176, 44],
      [240, 140],
    ]);
    expect(columns[1]?.y).toBe(240 + 140 + 20 + 44 + 20);
  });
});

describe("placeToSelect", () => {
  it.each([
    [{ column: 0, index: 1 }, "up", { column: 0, index: 0 }],
    [{ column: 0, index: 1 }, "down", { column: 0, index: 2 }],
    [{ column: 0, index: 0 }, "up", null],
    [{ column: 0, index: 2 }, "down", null],
    [{ column: 0, index: 0 }, "right", { column: 2, index: 0 }],
    [{ column: 0, index: 2 }, "right", { column: 2, index: 0 }],
    [{ column: 2, index: 0 }, "left", { column: 0, index: 0 }],
    [{ column: 0, index: 0 }, "left", null],
    [{ column: 2, index: 0 }, "right", null],
  ] as const)("from %j going %s is %j", (from, direction, expected) => {
    expect(placeToSelect(COUNTS, from, direction)).toEqual(expected);
  });
});

describe("placeToMove", () => {
  it.each([
    [{ column: 0, index: 1 }, "down", { column: 0, index: 2 }],
    [{ column: 0, index: 3 }, "down", null],
    [{ column: 0, index: 2 }, "right", { column: 1, index: 2 }],
    [{ column: 2, index: 0 }, "left", { column: 1, index: 0 }],
    [{ column: 2, index: 0 }, "right", null],
  ] as const)("from %j going %s is %j", (from, direction, expected) => {
    expect(placeToMove(SLOTS, from, direction)).toEqual(expected);
  });

  it("stops at a shorter column's empty spot", () => {
    expect(placeToMove([4, 2], { column: 0, index: 2 }, "right")).toEqual({
      column: 1,
      index: 1,
    });
  });
});
