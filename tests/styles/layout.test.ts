/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ELEMENT_BOXES } from "../../src/export/layout";
import { COLUMNS_PER_LINE } from "../../src/export/page";

const styles = readFileSync(
  new URL("../../styles.css", import.meta.url),
  "utf8",
);

function pageColumns(edge: string): number {
  const pattern = new RegExp(
    `--fn-${edge}: calc\\(100% \\* (\\d+) / ${String(COLUMNS_PER_LINE)}\\)`,
  );
  const columns = pattern.exec(styles)?.[1];
  if (columns === undefined) throw new Error(`No --fn-${edge} in styles.css`);
  return Number(columns);
}

function columnsAfter({ column, width }: { column: number; width: number }) {
  return COLUMNS_PER_LINE - column - width;
}

describe("styles.css places elements where the PDF does", () => {
  it("makes the column as wide as the page's text", () => {
    expect(styles).toContain(
      `--fn-page-width: calc(${String(COLUMNS_PER_LINE)} * var(--fn-char-width))`,
    );
  });

  it("starts character names at the PDF's column", () => {
    expect(pageColumns("character-start")).toBe(ELEMENT_BOXES.character.column);
  });

  it("gives dialogue the PDF's column and width", () => {
    expect(pageColumns("dialogue-start")).toBe(ELEMENT_BOXES.dialogue.column);
    expect(pageColumns("dialogue-end")).toBe(
      columnsAfter(ELEMENT_BOXES.dialogue),
    );
  });

  it("gives parentheticals the PDF's column and width", () => {
    expect(pageColumns("parenthetical-start")).toBe(
      ELEMENT_BOXES.parenthetical.column,
    );
    expect(pageColumns("parenthetical-end")).toBe(
      columnsAfter(ELEMENT_BOXES.parenthetical),
    );
  });
});
