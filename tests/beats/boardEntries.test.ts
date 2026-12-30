import { describe, expect, it } from "vitest";
import {
  columnsOf,
  inserted,
  matchEntries,
  movedTo,
  placeOf,
  sameEntries,
  withCardAt,
  withoutColumn,
} from "../../src/beats/boardEntries";
import type { BoardEntry } from "../../src/beats/boardEntries";
import type { Card } from "../../src/beats/boardText";

function card(title: string): Card {
  return { title, description: "", color: "sky" };
}

function entries(...titles: string[]): BoardEntry[] {
  return titles.map((title) => ({ id: title, item: card(title) }));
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

  it("never gives a card's id to a column", () => {
    const [first] = matchEntries(
      entries("A"),
      [{ name: "Act One", hidden: "" }],
      () => "new",
    );
    expect(first?.id).toBe("new");
  });

  it("gives identical cards distinct ids", () => {
    const current = [
      { id: "first", item: card("A") },
      { id: "second", item: card("A") },
    ];
    const ids = idsFor(current, "A", "A", "A");
    expect(new Set(ids).size).toBe(3);
  });
});

function column(name: string): BoardEntry {
  return { id: `# ${name}`, item: { name, hidden: "" } };
}

function outline(
  list: readonly BoardEntry[],
  showUnnamed?: boolean,
): Record<string, string[]> {
  return Object.fromEntries(
    columnsOf(list, "unnamed", showUnnamed).map(({ id, cards }) => [
      id,
      cards.map((entry) => entry.id),
    ]),
  );
}

describe("columnsOf", () => {
  it("reads a board with no # as one unnamed column", () => {
    expect(outline(entries("A", "B"))).toEqual({ unnamed: ["A", "B"] });
    expect(outline([])).toEqual({ unnamed: [] });
  });

  it("puts cards above the first # in an unnamed first column", () => {
    const list = [...entries("A"), column("One"), ...entries("B", "C")];
    expect(outline(list)).toEqual({ unnamed: ["A"], "# One": ["B", "C"] });
  });

  it("shows no unnamed column when the first item is a #", () => {
    const list = [column("One"), column("Two"), ...entries("A")];
    expect(outline(list)).toEqual({ "# One": [], "# Two": ["A"] });
  });

  it("can keep an emptied unnamed column, for a card dragged out of it", () => {
    const list = [column("One"), ...entries("A")];
    expect(outline(list, true)).toEqual({ unnamed: [], "# One": ["A"] });
  });
});

describe("placeOf", () => {
  it("finds a card's column and its place in it", () => {
    const columns = columnsOf(
      [...entries("A"), column("One"), ...entries("B", "C")],
      "unnamed",
    );
    expect(placeOf(columns, "C")).toEqual({ column: 1, index: 1 });
    expect(placeOf(columns, "missing")).toBeNull();
  });
});

describe("movedTo", () => {
  const list = [
    column("One"),
    ...entries("A", "B"),
    column("Two"),
    ...entries("C"),
    column("Three"),
  ];

  function idsAfter(id: string, to: { column: number; index: number }) {
    let spots = 0;
    return movedTo(
      list,
      id,
      to,
      (all) => columnsOf(all, "unnamed"),
      () => `new-${String((spots += 1))}`,
    ).map((entry) => entry.id);
  }

  it.each([
    [{ column: 0, index: 1 }, ["# One", "B", "A", "# Two", "C", "# Three"]],
    [
      { column: 1, index: 0 },
      ["# One", "new-1", "B", "# Two", "A", "C", "# Three"],
    ],
    [
      { column: 1, index: 1 },
      ["# One", "new-1", "B", "# Two", "C", "A", "# Three"],
    ],
    [
      { column: 2, index: 0 },
      ["# One", "new-1", "B", "# Two", "C", "# Three", "A"],
    ],
    [
      { column: 2, index: 1 },
      ["# One", "new-1", "B", "# Two", "C", "# Three", "new-2", "A"],
    ],
    [
      { column: 0, index: 2 },
      ["# One", "new-1", "B", "A", "# Two", "C", "# Three"],
    ],
  ])("moves a card to %j", (to, expected) => {
    expect(idsAfter("A", to)).toEqual(expected);
  });

  it("moves a card past the last column into a new one", () => {
    expect(idsAfter("A", { column: 3, index: 0 })).toEqual([
      "# One",
      "new-1",
      "B",
      "# Two",
      "C",
      "# Three",
      "new-2",
      "A",
    ]);
  });

  it("leaves no empty spot when a column's last card leaves it", () => {
    expect(idsAfter("B", { column: 1, index: 1 })).toEqual([
      "# One",
      "A",
      "# Two",
      "C",
      "B",
      "# Three",
    ]);
  });

  it("leaves the board alone when the card is missing", () => {
    expect(idsAfter("X", { column: 0, index: 0 })).toEqual(
      list.map((entry) => entry.id),
    );
  });
});

describe("withCardAt", () => {
  const spot = { id: "spot", item: { ...card(""), color: "gap" as const } };
  const list = [...entries("A", "B"), spot, ...entries("C")];

  it.each([
    [0, ["new", "A", "B", "C"]],
    [1, ["A", "new", "B", "C"]],
    [2, ["A", "B", "new", "C"]],
    [3, ["A", "B", "spot", "new", "C"]],
    [5, ["A", "B", "spot", "C", "pad", "new"]],
  ])(
    "puts a card at %i, pushing others only to the next empty spot",
    (index, ids) => {
      const [column] = columnsOf(list, "unnamed");
      if (!column) throw new Error("No column");
      const added = { id: "new", item: card("New") };
      const after = withCardAt(list, column, index, added, () => "pad");
      expect(after.map(({ id }) => id)).toEqual(ids);
    },
  );
});

describe("withoutColumn", () => {
  const list = [column("One"), ...entries("A"), column("Two"), ...entries("B")];

  it.each([
    [0, ["# Two", "B"]],
    [1, ["# One", "A"]],
  ])("takes column %i's cards with it", (index, left) => {
    const removed = columnsOf(list, "unnamed")[index];
    if (!removed) throw new Error("No column");
    const kept = withoutColumn(list, removed, () => "new");
    expect(kept.map((entry) => entry.id)).toEqual(left);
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
    expect(sameEntries(entries("A"), [{ id: "other", item: card("A") }])).toBe(
      false,
    );
  });
});
