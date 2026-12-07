import { describe, expect, it } from "vitest";
import {
  isFountainDisabled,
  isInScriptFolder,
  isScriptNote,
} from "../../src/fountain/scriptNote";

describe("isInScriptFolder", () => {
  it.each([
    "Scripts/draft.md",
    "Script/draft.md",
    "Screenplay/draft.md",
    "Screenplays/draft.md",
    "scripts/draft.md",
    "SCREENPLAYS/draft.md",
    "Projects/Heist/scripts/draft.md",
    "Scripts/Heist/Act One/draft.md",
  ])("accepts %j", (path) => {
    expect(isInScriptFolder(path)).toBe(true);
  });

  it.each([
    ["note at the vault root", "draft.md"],
    ["note named like a script folder", "Scripts.md"],
    ["folder that only contains the word", "My Scripts/draft.md"],
    ["folder with a suffix", "Scripts-old/draft.md"],
    ["unrelated folder", "Notes/draft.md"],
  ])("rejects %s", (_reason, path) => {
    expect(isInScriptFolder(path)).toBe(false);
  });
});

describe("isFountainDisabled", () => {
  it("is true only for boolean false", () => {
    expect(isFountainDisabled({ fountain: false })).toBe(true);
  });

  it.each([
    ["no frontmatter", undefined],
    ["no fountain key", { title: "The Drawer" }],
    ["fountain: true", { fountain: true }],
    ["the string 'false'", { fountain: "false" }],
    ["null", { fountain: null }],
  ])("is false for %s", (_reason, frontmatter) => {
    expect(isFountainDisabled(frontmatter)).toBe(false);
  });
});

describe("isScriptNote", () => {
  it("accepts a Markdown note in a script folder", () => {
    expect(isScriptNote({ path: "Scripts/draft.md" })).toBe(true);
  });

  it("accepts an upper-case extension", () => {
    expect(isScriptNote({ path: "Scripts/draft.MD" })).toBe(true);
  });

  it("rejects a non-Markdown file in a script folder", () => {
    expect(isScriptNote({ path: "Scripts/draft.fountain" })).toBe(false);
  });

  it("rejects a Markdown note outside a script folder", () => {
    expect(isScriptNote({ path: "Notes/draft.md" })).toBe(false);
  });

  it("rejects a note that opts out with fountain: false", () => {
    expect(
      isScriptNote({
        path: "Scripts/characters.md",
        frontmatter: { fountain: false },
      }),
    ).toBe(false);
  });
});
