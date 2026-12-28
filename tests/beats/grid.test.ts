import { describe, expect, it } from "vitest";
import {
  boardHeight,
  cardPosition,
  gridFor,
  indexAt,
  neighborIndex,
} from "../../src/beats/grid";

describe("gridFor", () => {
  it("fits as many cards at least 300 wide as the width holds, stretched to fill the row", () => {
    const grid = gridFor(1000);
    expect(grid).toMatchObject({ cardWidth: 306, cardHeight: 180, columns: 3 });
    expect(grid.left).toBe(20);
    expect(grid.left + 3 * grid.cardWidth + 2 * 20).toBeLessThanOrEqual(980);
  });

  it("adds a column once another 300-wide card fits", () => {
    expect(gridFor(1299).columns).toBe(3);
    expect(gridFor(1300)).toMatchObject({ columns: 4, cardWidth: 300 });
  });

  it("keeps one column in a pane narrower than two cards", () => {
    expect(gridFor(620).columns).toBe(1);
  });

  it("uses full-width cards 140 high on a phone", () => {
    expect(gridFor(390)).toMatchObject({
      cardWidth: 358,
      cardHeight: 140,
      columns: 1,
      left: 16,
    });
  });
});

describe("card positions", () => {
  const grid = gridFor(1000);

  it("places cards in story order, row by row", () => {
    expect(cardPosition(grid, 0)).toEqual({ x: 20, y: 20 });
    expect(cardPosition(grid, 4)).toEqual({ x: 346, y: 220 });
  });

  it("finds the nearest place for a dragged card", () => {
    expect(indexAt(grid, { x: 340, y: 230 }, 9)).toBe(4);
    expect(indexAt(grid, { x: -500, y: -500 }, 9)).toBe(0);
    expect(indexAt(grid, { x: 5000, y: 5000 }, 9)).toBe(8);
  });

  it("finds the place on a phone's single column", () => {
    expect(indexAt(gridFor(390), { x: 40, y: 340 }, 5)).toBe(2);
  });

  it("leaves room under the last row for the add button", () => {
    expect(boardHeight(grid, 4)).toBe(20 + 2 * 200 + 150);
  });
});

describe("neighborIndex", () => {
  it.each([
    [4, "left", 3],
    [4, "right", 5],
    [4, "up", 1],
    [4, "down", 7],
    [0, "left", null],
    [7, "down", null],
  ] as const)("from %i going %s is %s", (index, direction, expected) => {
    expect(neighborIndex(index, direction, 3, 9)).toBe(expected);
  });
});
