import { PAPERS, textLinesPerPage } from "../../src/export/paper";
import { describe, expect, it } from "vitest";
import {
  fieldLines,
  layoutTitlePage,
  scriptTitle,
} from "../../src/export/titlePage";
import type { Page } from "../../src/export/page";
import { plainText } from "../../src/export/styledText";

const LAST_ROW = textLinesPerPage(PAPERS.letter) - 1;
const BOTTOM_LEFT_COLUMN = -5;

function texts(page: Page): string[] {
  return page.lines.map((line) => plainText(line.runs));
}

function lineWithText(page: Page, text: string) {
  return page.lines.find((line) => plainText(line.runs) === text);
}

describe("layoutTitlePage", () => {
  const page = layoutTitlePage(
    {
      title: "The Drawer",
      credit: "Written by",
      author: "Mike",
      draft_date: "2026-12-07",
      contact: "you@example.com\n555-0100\n",
    },
    "draft",
    PAPERS.letter,
  );

  it("stacks title, credit, and author with two blank lines between", () => {
    const rows = ["THE DRAWER", "Written by", "Mike"].map(
      (text) => lineWithText(page, text)?.row,
    );
    expect(rows).toEqual([18, 21, 24]);
  });

  it("centers the title on the page, not on the text block", () => {
    expect(lineWithText(page, "THE DRAWER")?.column).toBe(22);
  });

  it("centers on an A4 page too", () => {
    const a4 = layoutTitlePage({ title: "The Drawer" }, "x", PAPERS.a4);
    expect(lineWithText(a4, "THE DRAWER")?.column).toBe(21);
  });

  it("prints the title in bold capitals", () => {
    const runs = lineWithText(page, "THE DRAWER")?.runs ?? [];
    expect(runs.length).toBeGreaterThan(0);
    expect(runs.every((run) => run.style.bold)).toBe(true);
  });

  it("leaves the other fields as typed", () => {
    expect(lineWithText(page, "Written by")?.runs[0]?.style.bold).toBe(false);
  });

  it("puts the contact in the bottom-left corner", () => {
    expect(lineWithText(page, "you@example.com")).toMatchObject({
      row: LAST_ROW - 1,
      column: BOTTOM_LEFT_COLUMN,
    });
    expect(lineWithText(page, "555-0100")?.row).toBe(LAST_ROW);
  });

  it("puts the draft date in the bottom-right corner", () => {
    expect(lineWithText(page, "2026-12-07")).toMatchObject({
      row: LAST_ROW,
      column: 50,
    });
  });

  it("has no page number", () => {
    expect(page.numberLabel).toBeNull();
  });

  it("uses the file name when there is no title and leaves off empty fields", () => {
    const fallback = layoutTitlePage(
      { credit: "", author: null },
      "Heist",
      PAPERS.letter,
    );
    expect(texts(fallback)).toEqual(["HEIST"]);
  });

  it("prints emphasis in the title", () => {
    const styled = layoutTitlePage({ title: "_HEIST_" }, "x", PAPERS.letter);
    expect(styled.lines[0]?.runs[0]?.style.underline).toBe(true);
  });
});

describe("fieldLines", () => {
  it.each([
    ["a string", "Mike", ["Mike"]],
    ["a multi-line string", "a\n\n b \n", ["a", "b"]],
    ["an accent typed as two characters", "Cafe\u0301", ["Caf\u00e9"]],
    ["a list", ["Mike", "Sam"], ["Mike", "Sam"]],
    ["a number", 2026, ["2026"]],
    ["a date", new Date("2026-12-07T00:00:00Z"), ["2026-12-07"]],
    ["nothing", undefined, []],
    ["a boolean", true, []],
  ])("reads %s", (_reason, value, expected) => {
    expect(fieldLines(value)).toEqual(expected);
  });
});

describe("scriptTitle", () => {
  it("joins a multi-line title", () => {
    expect(scriptTitle({ title: "The\nDrawer" }, "x")).toBe("The Drawer");
  });

  it("drops Markdown and emphasis markers", () => {
    expect(scriptTitle({ title: "**THE _DRAWER_** [[x|Y]]" }, "x")).toBe(
      "THE DRAWER Y",
    );
  });

  it("uses the file name when the title has no printable text", () => {
    expect(scriptTitle({ title: "![[cover.png]]" }, "Heist")).toBe("Heist");
  });

  it("falls back to the file name", () => {
    expect(scriptTitle(undefined, "Heist")).toBe("Heist");
  });
});

describe("layoutTitlePage with every field", () => {
  const page = layoutTitlePage(
    {
      title: "Heist",
      author: "Mike",
      source: "Based on the novel by Sam",
      draft_date: "2026-01-01",
      revision: "Blue draft",
      notes: "Do not share",
      copyright: "(c) 2026 Mike",
      contact: "you@example.com",
    },
    "x",
    PAPERS.letter,
  );

  it("centers the source under the author", () => {
    expect(lineWithText(page, "Based on the novel by Sam")).toMatchObject({
      row: 24,
    });
  });

  it("stacks notes, copyright, and contact in the bottom-left corner", () => {
    const rows = ["Do not share", "(c) 2026 Mike", "you@example.com"].map(
      (text) => lineWithText(page, text),
    );
    expect(rows.map((line) => line?.row)).toEqual([
      LAST_ROW - 4,
      LAST_ROW - 2,
      LAST_ROW,
    ]);
    expect(rows.every((line) => line?.column === BOTTOM_LEFT_COLUMN)).toBe(
      true,
    );
  });

  it("puts the draft date under the revision", () => {
    expect(lineWithText(page, "Blue draft")?.row).toBe(LAST_ROW - 2);
    expect(lineWithText(page, "2026-01-01")?.row).toBe(LAST_ROW);
  });
});

describe("layoutTitlePage with more text than fits", () => {
  const lines = (count: number, label: string): string =>
    Array.from({ length: count }, (_, i) => `${label} ${String(i + 1)}`).join(
      "\n",
    );

  it("keeps the corner blocks below the centered block and on the page", () => {
    const page = layoutTitlePage(
      { title: "THE DRAWER", notes: lines(60, "note"), contact: "you@x.io" },
      "draft",
      PAPERS.letter,
    );
    const title = lineWithText(page, "THE DRAWER");
    const corner = page.lines.filter((line) => line !== title);
    expect(Math.min(...corner.map((line) => line.row))).toBe(
      (title?.row ?? 0) + 2,
    );
    expect(lineWithText(page, "you@x.io")?.row).toBe(LAST_ROW);
    expect(texts(page)).not.toContain("note 1");
  });

  it("ends the corner blocks on the last line of text of an A4 page", () => {
    const page = layoutTitlePage(
      { title: "THE DRAWER", contact: "you@x.io" },
      "draft",
      PAPERS.a4,
    );
    expect(lineWithText(page, "you@x.io")?.row).toBe(57);
  });

  it("drops centered lines that would run past the last row", () => {
    const page = layoutTitlePage(
      { title: lines(60, "line") },
      "draft",
      PAPERS.letter,
    );
    expect(texts(page)[0]).toBe("LINE 1");
    expect(Math.max(...page.lines.map((line) => line.row))).toBe(LAST_ROW);
  });
});
