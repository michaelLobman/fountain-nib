import { describe, expect, it } from "vitest";
import { matchCase } from "../../src/synonyms/matchCase";

describe("matchCase", () => {
  it.each([
    ["lowercase", "walked", "strolled", "strolled"],
    ["capitalized", "Walked", "strolled", "Strolled"],
    ["all caps", "WALKED", "strolled", "STROLLED"],
    ["all caps with an apostrophe", "DON'T", "do not", "DO NOT"],
    ["a capitalized phrase", "Look at", "examine", "Examine"],
    ["an all-caps phrase", "LOOK AT", "take a look", "TAKE A LOOK"],
    ["a single capital letter", "I", "me", "Me"],
    ["lowercase, keeping a proper noun", "town", "Hollywood", "Hollywood"],
    ["text with no letters", "42", "forty", "forty"],
  ])("matches %s", (_case, original, replacement, expected) => {
    expect(matchCase(original, replacement)).toBe(expected);
  });
});
