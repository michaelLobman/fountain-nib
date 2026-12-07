import { describe, expect, it } from "vitest";
import { findUnderlineRanges } from "../../src/fountain/emphasis";

function underlined(text: string): string[] {
  return findUnderlineRanges(text).map(({ from, to }) => text.slice(from, to));
}

describe("findUnderlineRanges", () => {
  it.each([
    ["a single word", "She _never_ lies.", ["_never_"]],
    ["several words", "_Not again._", ["_Not again._"]],
    ["two spans", "_one_ and _two_", ["_one_", "_two_"]],
    ["bold inside", "_**loud**_", ["_**loud**_"]],
    ["an escaped underscore inside", "_a\\_b_", ["_a\\_b_"]],
  ])("finds %s", (_reason, text, expected) => {
    expect(underlined(text)).toEqual(expected);
  });

  it.each([
    ["snake_case words", "snake_case_name"],
    ["a space after the opener", "_ not_"],
    ["a space before the closer", "_not _"],
    ["an escaped opener", "\\_not_"],
    ["double underscores", "__init__"],
    ["an unclosed span", "_open"],
    ["a URL", "see https://example.com/_page_ now"],
    ["inline code", "run `_init_` first"],
  ])("ignores %s", (_reason, text) => {
    expect(underlined(text)).toEqual([]);
  });

  it("finds spans next to inline code and URLs", () => {
    expect(underlined("`code` _yes_ https://x.io")).toEqual(["_yes_"]);
  });

  it("returns offsets into the original text", () => {
    expect(findUnderlineRanges("a _b_")).toEqual([{ from: 2, to: 5 }]);
  });
});
