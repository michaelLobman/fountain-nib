import { describe, expect, it } from "vitest";
import { classifyLines } from "../../src/fountain/classify";
import { mergeTitleFields, readTitlePage } from "../../src/fountain/titlePage";

function read(text: string) {
  return readTitlePage(text.split("\n"));
}

describe("readTitlePage", () => {
  it("reads key: value lines up to the first blank line", () => {
    expect(
      read("Title: The Test\nCredit: written by\nAuthor: Michael\n\nINT. HALL"),
    ).toEqual({ title: "The Test", credit: "written by", author: "Michael" });
  });

  it("joins indented continuation lines and normalizes multi-word keys", () => {
    expect(
      read(
        "Title:\n    _THE TEST_\n    Part Two\nDraft date: 2026-12-07\nContact:\n\tyou@example.com\n\t555-0100",
      ),
    ).toEqual({
      title: "_THE TEST_\nPart Two",
      draft_date: "2026-12-07",
      contact: "you@example.com\n555-0100",
    });
  });

  it("leaves inline comments out of values", () => {
    expect(read("Title: The %%working%% Drawer\n\nGo.")).toEqual({
      title: "The Drawer",
    });
  });

  it("starts after frontmatter and leading blank lines", () => {
    expect(read("---\nfoo: bar\n---\n\nTitle: The Test\n\nGo.")).toEqual({
      title: "The Test",
    });
  });

  it.each(["Go.", "Note: she leaves.", "INT. HALL - DAY\n\nTitle: Late"])(
    "finds no title page in %j",
    (text) => {
      expect(read(text)).toEqual({});
    },
  );
});

describe("mergeTitleFields", () => {
  it("lets the title page win over frontmatter", () => {
    expect(
      mergeTitleFields({ title: "Old", credit: "by" }, { title: "New" }),
    ).toEqual({ title: "New", credit: "by" });
  });

  it("reads frontmatter keys in any case, with spaces", () => {
    expect(
      mergeTitleFields({ Title: "X", "Draft date": "Monday" }, {}),
    ).toEqual({ title: "X", draft_date: "Monday" });
  });

  it("treats author and authors as one field, named author", () => {
    expect(mergeTitleFields({ author: "Old" }, { authors: "New" })).toEqual({
      author: "New",
    });
    expect(mergeTitleFields({ authors: "Sam" }, {})).toEqual({
      author: "Sam",
    });
  });

  it("treats date and draft date as one field, named draft_date", () => {
    expect(
      mergeTitleFields({ draft_date: "2026-01-01" }, { date: "2026-12-09" }),
    ).toEqual({ draft_date: "2026-12-09" });
    expect(mergeTitleFields({ Date: "Monday" }, {})).toEqual({
      draft_date: "Monday",
    });
  });

  it("prefers author over authors, and draft date over date, from one source", () => {
    expect(
      mergeTitleFields(
        { draft_date: "2026-12-07", date: "2026-01-01" },
        { author: "Mike", authors: "Sam" },
      ),
    ).toEqual({ draft_date: "2026-12-07", author: "Mike" });
  });
});

describe("classifyLines: title page", () => {
  it("marks the title page block and classifies the rest as usual", () => {
    const kinds = classifyLines(
      "Title: The Test\nAuthor: Mike\n\n.OVER BLACK.\n\nGo.".split("\n"),
    ).map((line) => line.kind);
    expect(kinds).toEqual([
      "titlePage",
      "titlePage",
      "blank",
      "sceneHeading",
      "blank",
      "action",
    ]);
  });
});
