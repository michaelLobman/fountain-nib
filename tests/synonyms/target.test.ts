import { describe, expect, it } from "vitest";
import { findTarget } from "../../src/synonyms/target";

function targetAtMarks(marked: string) {
  const from = marked.indexOf("|");
  const last = marked.lastIndexOf("|");
  const line = marked.replaceAll("|", "");
  return findTarget(line, from, last === from ? from : last - 1);
}

function textAt(marked: string): string | null {
  const result = targetAtMarks(marked);
  return result.ok ? result.target.text : null;
}

describe("findTarget with a cursor", () => {
  it.each([
    ["inside a word", "Mara lo|oks away.", "looks"],
    ["at the start of a word", "Mara |looks away.", "looks"],
    ["just after a word", "Mara looks| away.", "looks"],
    ["just before punctuation", "She waits.|", "waits"],
    ["before a question mark and quote", '"Where is it?"|', "it"],
    ["a word with an apostrophe", "She does|n't move.", "doesn't"],
    ["a hyphenated word", "A half-|hearted wave.", "half-hearted"],
    ["a word in quotes", 'He says "go|"', "go"],
    ["an all-caps word", "MA|RA", "MARA"],
    ["an accented word", "A caf|é table.", "café"],
  ])("finds %s", (_case, marked, expected) => {
    expect(textAt(marked)).toBe(expected);
  });

  it("gives the position of the word within the line", () => {
    expect(targetAtMarks("Mara lo|oks away.")).toEqual({
      ok: true,
      target: { from: 5, to: 10, text: "looks" },
    });
  });

  it("leaves out quotes around the word", () => {
    expect(targetAtMarks("'wai|t'")).toEqual({
      ok: true,
      target: { from: 1, to: 5, text: "wait" },
    });
  });

  it.each([
    ["between spaces", "Mara  |  looks"],
    ["on an empty line", "|"],
    ["on a number", "Page 4|2"],
    ["on punctuation", "Wait... |--"],
  ])("finds no word %s", (_case, marked) => {
    expect(targetAtMarks(marked)).toEqual({ ok: false, reason: "noWord" });
  });
});

describe("findTarget with a selection", () => {
  it("looks up a selected phrase", () => {
    expect(textAt("She |takes care| of it.")).toBe("takes care");
  });

  it("trims spaces and punctuation around the selection", () => {
    expect(targetAtMarks("He |looks. |Then")).toEqual({
      ok: true,
      target: { from: 3, to: 8, text: "looks" },
    });
  });

  it("accepts up to four words", () => {
    expect(textAt("|one two three four|")).toBe("one two three four");
  });

  it("refuses more than four words", () => {
    expect(targetAtMarks("|one two three four five|")).toEqual({
      ok: false,
      reason: "tooManyWords",
    });
  });

  it("finds no word in a selection of punctuation", () => {
    expect(targetAtMarks("Wait|...|")).toEqual({ ok: false, reason: "noWord" });
  });

  it("accepts a selection made backwards", () => {
    expect(findTarget("Mara looks away.", 10, 5)).toEqual({
      ok: true,
      target: { from: 5, to: 10, text: "looks" },
    });
  });
});
