import { describe, expect, it } from "vitest";
import {
  inserted,
  matchEntries,
  moved,
  sameEntries,
} from "../../src/beats/boardEntries";
import type { BoardEntry } from "../../src/beats/boardEntries";
import type { Card } from "../../src/beats/boardText";

function card(title: string): Card {
  return { title, description: "", color: "sky" };
}

function entries(...titles: string[]): BoardEntry[] {
  return titles.map((title) => ({ id: title, card: card(title) }));
}

function idsFor(current: BoardEntry[], ...titles: string[]): string[] {
  let next = 0;
  return matchEntries(current, titles.map(card), () => {
    next += 1;
    return `new-${String(next)}`;
  }).map((entry) => entry.id);
}

describe("matchEntries", () => {
  it("keeps the ids of cards that didn't change, in their new order", () => {
    expect(idsFor(entries("A", "B", "C"), "B", "C")).toEqual(["B", "C"]);
  });

  it("keeps an edited card's id in place", () => {
    expect(idsFor(entries("A", "B", "C"), "A", "B2", "C")).toEqual([
      "A",
      "B",
      "C",
    ]);
  });

  it("gives a split-off card a new id without stealing a neighbor's", () => {
    expect(idsFor(entries("A", "B"), "A2", "X", "B")).toEqual([
      "A",
      "new-1",
      "B",
    ]);
  });

  it("gives identical cards distinct ids", () => {
    const current = [
      { id: "first", card: card("A") },
      { id: "second", card: card("A") },
    ];
    const ids = idsFor(current, "A", "A", "A");
    expect(new Set(ids).size).toBe(3);
  });
});

describe("moved", () => {
  it("moves an item to a new index", () => {
    expect(moved(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
  });

  it.each([
    [-1, 0],
    [0, 3],
  ])("leaves the list alone for a move from %i to %i", (from, to) => {
    expect(moved(["a", "b", "c"], from, to)).toEqual(["a", "b", "c"]);
  });
});

describe("inserted", () => {
  it("inserts at an index", () => {
    expect(inserted(["a", "c"], 1, "b")).toEqual(["a", "b", "c"]);
  });
});

describe("sameEntries", () => {
  it("compares ids and card text", () => {
    expect(sameEntries(entries("A"), entries("A"))).toBe(true);
    expect(sameEntries(entries("A"), entries("B"))).toBe(false);
    expect(sameEntries(entries("A"), [{ id: "other", card: card("A") }])).toBe(
      false,
    );
  });
});
