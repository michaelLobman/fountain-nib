import { describe, expect, it } from "vitest";
import {
  plainRun,
  sliceRuns,
  wrapRanges,
  wrapRuns,
} from "../../src/export/styledText";
import type { StyledRun } from "../../src/fountain/inlineText";

const BOLD = { bold: true, italic: false, underline: false };

function wrap(text: string, width: number): string[] {
  return wrapRanges(text, width).map(({ from, to }) => text.slice(from, to));
}

describe("wrapRanges", () => {
  it("keeps short text on one line", () => {
    expect(wrap("Mara waits.", 20)).toEqual(["Mara waits."]);
  });

  it("breaks at the last space that fits", () => {
    expect(wrap("one two three four", 9)).toEqual(["one two", "three", "four"]);
  });

  it("allows a line of exactly the width", () => {
    expect(wrap("abcde fgh", 5)).toEqual(["abcde", "fgh"]);
  });

  it("breaks after a hyphen when the whole word doesn't fit", () => {
    expect(wrap("the click-clack", 10)).toEqual(["the click-", "clack"]);
  });

  it("breaks before or after an em dash", () => {
    expect(wrap("I won't—say it", 7)).toEqual(["I won't", "—say it"]);
    expect(wrap("I won't—say it", 8)).toEqual(["I won't—", "say it"]);
  });

  it("prefers the latest break, space or dash", () => {
    expect(wrap("one x-ray two", 8)).toEqual(["one x-", "ray two"]);
  });

  it("splits words longer than the width", () => {
    expect(wrap("abcdefghij", 4)).toEqual(["abcd", "efgh", "ij"]);
  });

  it("never splits a character written as two code units", () => {
    expect(wrap("ab😀cd", 3)).toEqual(["ab", "😀c", "d"]);
  });

  it("drops spaces at line edges", () => {
    expect(wrap("  one   two  ", 4)).toEqual(["one", "two"]);
  });

  it("marks lines that end inside a word", () => {
    const text = "one x-ray two";
    expect(wrapRanges(text, 8).map(({ endsMidWord }) => endsMidWord)).toEqual([
      true,
      false,
    ]);
    expect(
      wrapRanges("one two", 4).map(({ endsMidWord }) => endsMidWord),
    ).toEqual([false, false]);
  });

  it("returns nothing for empty text", () => {
    expect(wrap("   ", 10)).toEqual([]);
  });

  it("keeps a first line's indent when asked, as the editor shows it", () => {
    const text = "   one two three";
    const ranges = wrapRanges(text, 9, { keepsIndent: true });
    expect(ranges.map(({ from, to }) => text.slice(from, to))).toEqual([
      "   one",
      "two three",
    ]);
    expect(wrapRanges("   ", 9, { keepsIndent: true })).toEqual([]);
  });
});

describe("wrapRuns and sliceRuns", () => {
  const runs: StyledRun[] = [plainRun("go "), { text: "now", style: BOLD }];

  it("keeps each run's style across a wrap", () => {
    expect(wrapRuns(runs, 3)).toEqual([
      { runs: [plainRun("go")], endsMidWord: false },
      { runs: [{ text: "now", style: BOLD }], endsMidWord: false },
    ]);
  });

  it("slices across run boundaries", () => {
    expect(sliceRuns(runs, { from: 1, to: 4 })).toEqual([
      plainRun("o "),
      { text: "n", style: BOLD },
    ]);
  });
});
