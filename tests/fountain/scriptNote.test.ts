import { describe, expect, it } from "vitest";
import { isScriptNote } from "../../src/fountain/scriptNote";

describe("isScriptNote", () => {
  it.each([
    ["a note at the vault root", "draft.md"],
    ["a note in any folder", "Projects/Heist/draft.md"],
    ["an upper-case extension", "draft.MD"],
  ])("accepts %s with fountain: true", (_reason, path) => {
    expect(isScriptNote({ path, frontmatter: { fountain: true } })).toBe(true);
  });

  it.each([
    ["no frontmatter", undefined],
    ["no fountain property", { title: "The Drawer" }],
    ["fountain: false", { fountain: false }],
    ["the string 'true'", { fountain: "true" }],
    ["null", { fountain: null }],
  ])("rejects a note with %s", (_reason, frontmatter) => {
    expect(isScriptNote({ path: "draft.md", frontmatter })).toBe(false);
  });

  it("rejects a file that isn't Markdown", () => {
    expect(
      isScriptNote({ path: "draft.fountain", frontmatter: { fountain: true } }),
    ).toBe(false);
  });

  it("ignores the folder a note is in", () => {
    expect(isScriptNote({ path: "Scripts/draft.md" })).toBe(false);
  });
});
