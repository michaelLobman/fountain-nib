import { describe, expect, it } from "vitest";
import {
  columnsOf,
  inserted,
  matchEntries,
  movedTo,
  placeOf,
  sameEntries,
  withCardAt,
  withFirstColumnKept,
  withoutTrailingColumns,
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
    columnsOf(list, showUnnamed).map(({ id, cards }) => [
      id ?? "unnamed",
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
    const columns = columnsOf([
      ...entries("A"),
      column("One"),
      ...entries("B", "C"),
    ]);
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
      (all) => columnsOf(all),
      () => `new-${String((spots += 1))}`,
    ).map((entry) => entry.id);
  }

  it.each([
    [{ column: 0, index: 1 }, ["# One", "B", "A", "# Two", "C", "# Three"]],
    [
      { column: 0, index: 2 },
      ["# One", "B", "new-1", "A", "# Two", "C", "# Three"],
    ],
    [{ column: 1, index: 0 }, ["# One", "B", "# Two", "A", "C", "# Three"]],
    [{ column: 1, index: 1 }, ["# One", "B", "# Two", "C", "A", "# Three"]],
    [{ column: 2, index: 0 }, ["# One", "B", "# Two", "C", "# Three", "A"]],
    [
      { column: 2, index: 1 },
      ["# One", "B", "# Two", "C", "# Three", "new-1", "A"],
    ],
  ])("moves a card to %j, closing up where it was", (to, expected) => {
    expect(idsAfter("A", to)).toEqual(expected);
  });

  it("starts a new column past the last one, in the row it's dropped on", () => {
    expect(idsAfter("A", { column: 3, index: 1 })).toEqual([
      "# One",
      "B",
      "# Two",
      "C",
      "# Three",
      "new-2",
      "new-1",
      "A",
    ]);
  });

  it("leaves the columns it skips empty", () => {
    expect(idsAfter("A", { column: 4, index: 0 })).toEqual([
      "# One",
      "B",
      "# Two",
      "C",
      "# Three",
      "new-1",
      "new-2",
      "A",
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
    [0, ["new", "A", "B", "spot", "C"]],
    [1, ["A", "new", "B", "spot", "C"]],
    [2, ["A", "B", "new", "C"]],
    [3, ["A", "B", "spot", "new", "C"]],
    [5, ["A", "B", "spot", "C", "pad", "new"]],
  ])(
    "puts a card at %i, filling an empty spot only if one is there",
    (index, ids) => {
      const added = { id: "new", item: card("New") };
      const after = withCardAt(
        list,
        columnsOf(list),
        { column: 0, index },
        added,
        () => "pad",
      );
      expect(after.map(({ id }) => id)).toEqual(ids);
    },
  );
});

describe("withFirstColumnKept", () => {
  const kept = (before: BoardEntry[], after: BoardEntry[]) =>
    withFirstColumnKept(before, after, () => "new").map(({ id }) => id);

  it("gives cards above the first heading one once they're gone", () => {
    const rest = [column("Two"), ...entries("B")];
    expect(kept([...entries("A"), ...rest], rest)).toEqual([
      "new",
      "# Two",
      "B",
    ]);
    expect(kept(rest, rest)).toEqual(["# Two", "B"]);
    expect(kept(entries("A"), [])).toEqual([]);
  });
});

describe("withoutTrailingColumns", () => {
  const bare = (id: string) => ({ id, item: { name: "", hidden: "\n" } });

  it("drops empty columns at the end, up to one with a card or a name", () => {
    const ids = (...list: BoardEntry[]) =>
      withoutTrailingColumns(list).map(({ id }) => id);
    expect(ids(bare("1"), ...entries("A"), bare("2"), bare("3"))).toEqual([
      "1",
      "A",
    ]);
    expect(ids(bare("1"), column("Two"), bare("3"))).toEqual(["1", "# Two"]);
    const noted = { id: "2", item: { name: "", hidden: "Note\n" } };
    expect(ids(noted, bare("3"))).toEqual(["2"]);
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
