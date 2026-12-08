import { describe, expect, it } from "vitest";
import {
  canBeVerb,
  isSynonym,
  primaryPartOfSpeech,
} from "../../src/synonyms/partOfSpeech";

describe("primaryPartOfSpeech", () => {
  it.each([
    [["syn", "v", "n"], "verb"],
    [["n", "v"], "noun"],
    [["adj", "n"], "adjective"],
    [["adv"], "adverb"],
    [["syn", "f:3.2"], null],
    [[], null],
  ])("%j → %j", (tags, expected) => {
    expect(primaryPartOfSpeech(tags)).toBe(expected);
  });
});

describe("canBeVerb and isSynonym", () => {
  it("read the tags", () => {
    expect(canBeVerb(["n", "v"])).toBe(true);
    expect(canBeVerb(["n"])).toBe(false);
    expect(isSynonym(["syn", "n"])).toBe(true);
    expect(isSynonym(["n"])).toBe(false);
  });
});
