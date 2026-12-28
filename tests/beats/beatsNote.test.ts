import { describe, expect, it } from "vitest";
import {
  beatsPropertyKey,
  canBecomeBeatsNote,
  isBeatsNote,
} from "../../src/beats/beatsNote";

describe("isBeatsNote", () => {
  it.each(["beats", "Beats", " BEATS "])(
    "accepts the property named %j",
    (key) => {
      expect(isBeatsNote({ path: "a.md", frontmatter: { [key]: true } })).toBe(
        true,
      );
    },
  );

  it.each([
    ["no frontmatter", undefined],
    ["beats: false", { beats: false }],
    ["the string 'true'", { beats: "true" }],
    ["a script too", { beats: true, fountain: true }],
  ])("rejects a note with %s", (_reason, frontmatter) => {
    expect(isBeatsNote({ path: "a.md", frontmatter })).toBe(false);
  });

  it("rejects a file that isn't Markdown", () => {
    expect(
      isBeatsNote({ path: "a.canvas", frontmatter: { beats: true } }),
    ).toBe(false);
  });
});

describe("canBecomeBeatsNote", () => {
  it.each([
    ["a plain note", "a.md", {}, true],
    ["a board already", "a.md", { beats: true }, false],
    ["a script", "a.md", { fountain: true }, false],
    ["a canvas", "a.canvas", {}, false],
  ])("for %s is %s", (_name, path, frontmatter, expected) => {
    expect(canBecomeBeatsNote({ path, frontmatter })).toBe(expected);
  });
});

describe("beatsPropertyKey", () => {
  it("reuses the property's own spelling", () => {
    expect(beatsPropertyKey({ Beats: false })).toBe("Beats");
    expect(beatsPropertyKey({})).toBe("beats");
  });
});
