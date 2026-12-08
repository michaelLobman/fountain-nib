import { describe, expect, it } from "vitest";
import {
  baseOfThirdPerson,
  isInflectedVerb,
  thirdPerson,
} from "../../src/synonyms/verbForms";

describe("baseOfThirdPerson", () => {
  it.each([
    ["looks", "look"],
    ["peers", "peer"],
    ["smiles", "smile"],
    ["tries", "try"],
    ["watches", "watch"],
    ["pushes", "push"],
    ["passes", "pass"],
    ["fixes", "fix"],
    ["goes", "go"],
    ["dies", "die"],
    ["looks at", "look at"],
    ["Grabs", "grab"],
  ])("%j → %j", (word, base) => {
    expect(baseOfThirdPerson(word)).toBe(base);
  });

  it.each(["look", "pass", "focus", "this", "is", "was", "at", "run up"])(
    "finds no base for %j",
    (word) => {
      expect(baseOfThirdPerson(word)).toBeNull();
    },
  );
});

describe("thirdPerson", () => {
  it.each([
    ["stare", "stares"],
    ["watch", "watches"],
    ["push", "pushes"],
    ["fix", "fixes"],
    ["go", "goes"],
    ["pass", "passes"],
    ["spy", "spies"],
    ["play", "plays"],
    ["have", "has"],
    ["be", "is"],
    ["take care", "takes care"],
    ["take hold of", "takes hold of"],
  ])("%j → %j", (verb, inflected) => {
    expect(thirdPerson(verb)).toBe(inflected);
  });
});

describe("isInflectedVerb", () => {
  it.each([
    "strolling",
    "strolled",
    "stared",
    "laughs",
    "glows",
    "watches",
    "went",
    "shook",
  ])("is true for %j", (word) => {
    expect(isInflectedVerb(word)).toBe(true);
  });

  it.each([
    "bring",
    "spring",
    "string",
    "fling",
    "bleed",
    "speed",
    "shred",
    "stare",
    "pass",
    "take care",
  ])("is false for %j", (word) => {
    expect(isInflectedVerb(word)).toBe(false);
  });
});
