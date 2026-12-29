import { describe, expect, it } from "vitest";
import {
  cardPosition,
  layoutFor,
  placeAt,
  placeToMove,
  placeToSelect,
} from "../../src/beats/columnLayout";

describe("columns side by side", () => {
  const layout = layoutFor([2, 0, 3]);

  it("gives every column the same fixed width, 20 apart", () => {
    expect(layout.cardWidth).toBe(300);
    expect(layout.columns.map(({ x }) => x)).toEqual([20, 340, 660]);
    expect(layout.width).toBe(1300);
  });

  it("is as tall as its longest column, with room for the add button", () => {
    expect(layout.height).toBe(52 + 3 * 200 + 44 + 150);
  });

  it("makes every column as tall as the board, so its header stays in view", () => {
    for (const { y, height } of layout.columns) {
      expect([y, height]).toEqual([0, layout.height]);
    }
  });

  it("puts Add column after the last column and Add card after each one's cards", () => {
    expect(layout.addColumn).toEqual({ x: 980, y: 52 });
    expect(layout.columns.map(({ cardsEnd }) => cardsEnd)).toEqual([
      452, 52, 652,
    ]);
  });

  it("stacks a column's cards under its header", () => {
    expect(cardPosition(layout, { column: 0, index: 0 })).toEqual({
      x: 20,
      y: 52,
    });
    expect(cardPosition(layout, { column: 2, index: 1 })).toEqual({
      x: 660,
      y: 252,
    });
  });
});

describe("placeAt", () => {
  const layout = layoutFor([2, 0, 3]);
  const from = { column: 0, index: 0 };

  it.each([
    [
      { x: 30, y: 240 },
      { column: 0, index: 1 },
    ],
    [
      { x: 350, y: 700 },
      { column: 1, index: 0 },
    ],
    [
      { x: 650, y: 260 },
      { column: 2, index: 1 },
    ],
    [
      { x: 5000, y: 5000 },
      { column: 2, index: 3 },
    ],
    [
      { x: -500, y: -500 },
      { column: 0, index: 0 },
    ],
  ])("finds the nearest place to %j", (point, place) => {
    expect(placeAt(layout, point, from)).toEqual(place);
  });

  it("never leaves a gap at the end of the card's own column", () => {
    expect(placeAt(layout, { x: 20, y: 5000 }, from)).toEqual({
      column: 0,
      index: 1,
    });
  });
});

const COUNTS = [3, 0, 1];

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
    [{ column: 0, index: 2 }, "down", null],
    [{ column: 0, index: 2 }, "right", { column: 1, index: 0 }],
    [{ column: 2, index: 0 }, "left", { column: 1, index: 0 }],
    [{ column: 2, index: 0 }, "right", null],
  ] as const)("from %j going %s is %j", (from, direction, expected) => {
    expect(placeToMove(COUNTS, from, direction)).toEqual(expected);
  });

  it("moves past a shorter column's last card, to its end", () => {
    expect(placeToMove([3, 1], { column: 0, index: 2 }, "right")).toEqual({
      column: 1,
      index: 1,
    });
  });
});
