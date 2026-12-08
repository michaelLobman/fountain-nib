import { describe, expect, it } from "vitest";
import type { DatamuseWord } from "../../src/synonyms/datamuse";
import { MAX_SECTION_WORDS, toSections } from "../../src/synonyms/sections";
import type { LookupResults } from "../../src/synonyms/sections";

const entry = (word: string, ...tags: string[]): DatamuseWord => ({
  word,
  tags,
});

function plain(query: string, words: DatamuseWord[]): LookupResults {
  return { query, words, thirdPerson: null };
}

describe("toSections for a plain word", () => {
  it("groups words by their main part of speech, in Datamuse's order", () => {
    expect(
      toSections(
        plain("angry", [
          entry("furious", "syn", "adj"),
          entry("irate", "adj"),
          entry("cross", "n", "adj"),
          entry("anger", "n"),
        ]),
      ),
    ).toEqual([
      { label: "Adjectives", words: ["furious", "irate"] },
      { label: "Nouns", words: ["cross", "anger"] },
    ]);
  });

  it("skips words without a part of speech", () => {
    expect(
      toSections(
        plain("door", [
          entry("doorway", "n"),
          entry("among"),
          entry("portal", "n"),
        ]),
      ),
    ).toEqual([{ label: "Nouns", words: ["doorway", "portal"] }]);
  });

  it("drops sections of a single word", () => {
    expect(
      toSections(
        plain("door", [
          entry("doorway", "n"),
          entry("portal", "n"),
          entry("ajar", "adv"),
        ]),
      ),
    ).toEqual([{ label: "Nouns", words: ["doorway", "portal"] }]);
  });

  it("drops forms of the looked-up word and repeats", () => {
    expect(
      toSections(
        plain("look", [
          entry("looking at", "syn", "n"),
          entry("looke", "n"),
          entry("view", "n"),
          entry("View", "n"),
          entry("gaze", "n"),
        ]),
      ),
    ).toEqual([{ label: "Nouns", words: ["view", "gaze"] }]);
  });

  it("keeps longer words that only start the same way", () => {
    expect(
      toSections(
        plain("car", [
          entry("carriage", "n"),
          entry("cart", "n"),
          entry("auto", "n"),
        ]),
      ),
    ).toEqual([{ label: "Nouns", words: ["carriage", "cart", "auto"] }]);
    expect(
      toSections(plain("door", [entry("doorway", "n"), entry("gate", "n")])),
    ).toEqual([{ label: "Nouns", words: ["doorway", "gate"] }]);
  });

  it("drops inflected verbs, which wouldn't fit the sentence", () => {
    expect(
      toSections(
        plain("walk", [
          entry("stroll", "v"),
          entry("strolling", "v"),
          entry("strolled", "v"),
          entry("strolls", "v"),
          entry("amble", "v"),
        ]),
      ),
    ).toEqual([{ label: "Verbs", words: ["stroll", "amble"] }]);
  });

  it("caps each section", () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      entry(`noun${String(i)}x`, "n"),
    );
    const [nouns] = toSections(plain("look", many));
    expect(nouns?.words).toHaveLength(MAX_SECTION_WORDS);
  });
});

describe("toSections for a third-person word", () => {
  const looks: LookupResults = {
    query: "looks",
    words: [
      entry("appear", "syn", "v"),
      entry("visage", "n"),
      entry("countenance", "n"),
    ],
    thirdPerson: {
      base: "look",
      verbSense: [
        entry("watch", "syn", "v", "n"),
        entry("observe", "syn", "v"),
        entry("concept", "syn", "n"),
        entry("account", "n", "v"),
      ],
      baseWords: [
        entry("stare", "n", "v"),
        entry("scrutinize", "v"),
        entry("glancing", "v"),
        entry("aspect", "n"),
      ],
    },
  };

  it("puts verbs first, with -s added back", () => {
    expect(toSections(looks)).toEqual([
      {
        label: "Verbs",
        words: ["watches", "observes", "scrutinizes", "appears"],
      },
      { label: "Nouns", words: ["visage", "countenance"] },
    ]);
  });

  it("orders by Datamuse's ranking when there's no verb meaning", () => {
    expect(
      toSections({
        query: "doors",
        words: [entry("doorways", "n"), entry("portals", "n")],
        thirdPerson: {
          base: "door",
          verbSense: [],
          baseWords: [entry("unbar", "v"), entry("shut", "v", "n")],
        },
      }).map((section) => section.label),
    ).toEqual(["Nouns", "Verbs"]);
  });
});
