import { describe, expect, it } from "vitest";
import { inserted } from "../../src/beats/boardEntries";
import {
  cardNearest,
  cardBox,
  layoutFor,
  placeAt,
  placeToMove,
  placeToSelect,
  steppedSize,
} from "../../src/beats/columnLayout";
import type { CardShape } from "../../src/beats/columnLayout";

function cards(...counts: number[]): CardShape[][] {
  return counts.map((count) => Array.from({ length: count }, () => "card"));
}

describe("columns side by side", () => {
  const layout = layoutFor({ width: 1000, height: 800 }, cards(2, 0, 3));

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
    expect(layout.addColumn).toEqual({
      x: 980,
      y: 52,
      width: 300,
      height: 400,
    });
    expect(layout.columns.map(({ cardsEnd }) => cardsEnd)).toEqual([
      452, 52, 652,
    ]);
  });

  it("makes Add column half the pane's height, never shorter than a card", () => {
    const heightIn = (height: number) =>
      layoutFor({ width: 1000, height }, cards(1)).addColumn.height;
    expect(heightIn(901)).toBe(451);
    expect(heightIn(200)).toBe(180);
  });

  it("stacks a column's cards under its header", () => {
    expect(cardBox(layout, { column: 0, index: 0 })).toMatchObject({
      x: 20,
      y: 52,
    });
    expect(cardBox(layout, { column: 2, index: 1 })).toMatchObject({
      x: 660,
      y: 252,
    });
  });
});

describe("columns stacked on a phone", () => {
  const layout = layoutFor({ width: 390, height: 800 }, cards(2, 0, 1));

  it("stacks columns in a pane narrower than 600", () => {
    expect(layoutFor({ width: 599, height: 800 }, cards(1)).stacked).toBe(true);
    expect(layoutFor({ width: 600, height: 800 }, cards(1)).stacked).toBe(
      false,
    );
  });

  it("uses full-width cards 140 high", () => {
    expect(layout).toMatchObject({ cardWidth: 358, cardHeight: 140 });
    expect(layout.width).toBe(390);
  });

  it("starts each column where the one before ends, so its divider lets go there", () => {
    expect(layout.columns.map(({ y, height }) => [y, height])).toEqual([
      [0, 436],
      [436, 116],
      [552, 276],
    ]);
    expect(cardBox(layout, { column: 2, index: 0 })).toMatchObject({
      x: 16,
      y: 604,
    });
  });

  it("puts Add column under the last column, with room below", () => {
    expect(layout.addColumn).toEqual({
      x: 16,
      y: 828,
      width: layout.cardWidth,
      height: 140,
    });
    expect(layout.height).toBe(828 + 140 + 150);
  });

  const from = { column: 0, index: 0 };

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
      { x: 16, y: 380 },
      { column: 1, index: 0 },
    ],
    [
      { x: 16, y: 560 },
      { column: 2, index: 0 },
    ],
    [
      { x: 16, y: 700 },
      { column: 2, index: 1 },
    ],
    [
      { x: 16, y: 5000 },
      { column: 3, index: 0 },
    ],
  ])("finds the place for a card dragged to %j", (point, place) => {
    expect(placeAt(layout, point, from, 3)).toEqual(place);
  });

  it("keeps a card where it lands once the columns shift around it", () => {
    const others = [1, 0, 1];
    for (let y = -100; y < 1100; y += 5) {
      let place = { column: 0, index: 0 };
      const step = () => {
        const counts = place.column === 3 ? [...others, 0] : others;
        const shown = counts.map((n, i) => n + Number(i === place.column));
        const from = place;
        place = placeAt(
          layoutFor({ width: 390, height: 800 }, cards(...shown)),
          { x: 16, y },
          from,
          3,
        );
        return place.column !== from.column || place.index !== from.index;
      };
      let steps = 0;
      while (step() && steps < 5) steps++;
      expect([y, steps < 5]).toEqual([y, true]);
    }
  });
});

describe("placeAt", () => {
  const layout = layoutFor({ width: 1000, height: 800 }, cards(2, 0, 3));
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
      { x: 650, y: 5000 },
      { column: 2, index: 3 },
    ],
    [
      { x: 5000, y: 5000 },
      { column: 3, index: 0 },
    ],
    [
      { x: -500, y: -500 },
      { column: 0, index: 0 },
    ],
  ])("finds the nearest place to %j", (point, place) => {
    expect(placeAt(layout, point, from, 3)).toEqual(place);
  });

  it("never leaves a gap at the end of the card's own column", () => {
    expect(placeAt(layout, { x: 20, y: 5000 }, from, 3)).toEqual({
      column: 0,
      index: 1,
    });
  });
});

const COUNTS = [3, 0, 1];

describe("card sizes", () => {
  const WIDE = { width: 1000, height: 800 };
  const PHONE = { width: 390, height: 800 };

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
  const PHONE = { width: 390, height: 800 };

  it("are as tall as a card side by side, so rows line up", () => {
    for (const size of ["small", "normal", "large"] as const) {
      const pane = { width: 1000, height: 800 };
      expect(layoutFor(pane, COLUMNS, size)).toEqual(
        layoutFor(pane, cards(3, 1), size),
      );
    }
  });

  it("are thin strips in the stacked list", () => {
    const { columns } = layoutFor(PHONE, COLUMNS);
    expect(columns[0]?.cards.map(({ y, height }) => [y, height])).toEqual([
      [52, 140],
      [212, 44],
      [276, 140],
    ]);
    expect(columns[1]?.y).toBe(276 + 140 + 20 + 44 + 20);
  });

  it("keep a dragged card or gap where it lands in the stacked list", () => {
    for (const dragged of ["card", "gap"] as const) {
      for (let y = -100; y < 1000; y += 5) {
        const others: CardShape[][] = [["gap", "card"], ["gap"]];
        let place = { column: 0, index: 0 };
        let moves = 0;
        for (; moves < 6; moves++) {
          const shown = place.column === 2 ? [...others, []] : others;
          const shapes = shown.map((column, i) =>
            i === place.column
              ? inserted(column, place.index, dragged)
              : column,
          );
          const to = placeAt(layoutFor(PHONE, shapes), { x: 16, y }, place, 2);
          if (to.column === place.column && to.index === place.index) break;
          place = to;
        }
        expect([dragged, y, moves < 6]).toEqual([dragged, y, true]);
      }
    }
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
