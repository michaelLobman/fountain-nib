import { PAPERS } from "../../src/export/paper";
import { describe, expect, it } from "vitest";
import { layoutScriptDocument } from "../../src/export/scriptDocument";
import type { Page } from "../../src/export/page";
import { plainText } from "../../src/export/styledText";

function texts(page: Page | undefined): string[] {
  return page?.lines.map((line) => plainText(line.runs)) ?? [];
}

describe("layoutScriptDocument", () => {
  const script = [
    "Title: The Drawer",
    "Author: Mike",
    "",
    "INT. KITCHEN - NIGHT",
    "",
    "Mara waits.",
  ].join("\r\n");

  it("puts the title page first and the script after it", () => {
    const { pages } = layoutScriptDocument(
      script,
      undefined,
      "draft",
      PAPERS.letter,
    );
    expect(texts(pages[0])).toEqual(["THE DRAWER", "Mike"]);
    expect(texts(pages[1])).toEqual(["INT. KITCHEN - NIGHT", "Mara waits."]);
  });

  it("lets the Fountain title page win over frontmatter", () => {
    const { info } = layoutScriptDocument(
      script,
      { title: "Old", authors: ["Sam"], credit: "Written by" },
      "draft",
      PAPERS.letter,
    );
    expect(info).toEqual({ title: "The Drawer", author: "Mike" });
  });

  it("falls back to frontmatter and the file name", () => {
    const { info, pages } = layoutScriptDocument(
      "Mara waits.",
      { authors: ["Sam", "Kim"] },
      "Heist",
      PAPERS.letter,
    );
    expect(info).toEqual({ title: "Heist", author: "Sam, Kim" });
    expect(texts(pages[0])).toEqual(["HEIST", "Sam", "Kim"]);
  });

  it("has no author when none is given", () => {
    expect(
      layoutScriptDocument("Mara waits.", {}, "x", PAPERS.letter).info.author,
    ).toBeNull();
  });
});
