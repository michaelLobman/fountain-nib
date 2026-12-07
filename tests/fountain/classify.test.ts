import { describe, expect, it } from "vitest";
import { classifyLines, isSceneHeadingText } from "../../src/fountain/classify";

/** Classifies a multi-line string, for readable fixtures. */
function classify(text: string): ReturnType<typeof classifyLines> {
  return classifyLines(text.split("\n"));
}

describe("isSceneHeadingText", () => {
  it.each([
    "INT. KITCHEN - NIGHT",
    "EXT. ROOFTOP - DAY",
    "EST. CITY SKYLINE",
    "INT./EXT. CAR - MOVING",
    "INT/EXT CAR - MOVING",
    "EXT/INT DOORWAY",
    "I/E TRAIN",
    "INT KITCHEN",
    "int. kitchen - night",
    "Ext. alley",
    "INT. KITCHEN - NIGHT #12#",
    "   INT. INDENTED THREE SPACES",
  ])("accepts %j", (line) => {
    expect(isSceneHeadingText(line)).toBe(true);
  });

  it.each([".FLASHBACK", ".snowglobe", ".1985"])(
    "accepts forced heading %j",
    (line) => {
      expect(isSceneHeadingText(line)).toBe(true);
    },
  );

  it.each([
    ["no dot or space after prefix", "INTERIOR KITCHEN"],
    ["prefix alone", "INT"],
    ["word that starts with a prefix", "Estimate the cost."],
    ["ellipsis", "...and then"],
    ["period then space", ". KITCHEN"],
    ["period then punctuation", ".?"],
    ["forced action", "!INT. NOT A HEADING"],
    ["four-space indent (Markdown code)", "    INT. KITCHEN"],
    ["tab indent (Markdown code)", "\tINT. KITCHEN"],
    ["empty line", ""],
  ])("rejects %s", (_reason, line) => {
    expect(isSceneHeadingText(line)).toBe(false);
  });
});

describe("classifyLines: scene heading context", () => {
  it("requires a blank line before and after", () => {
    expect(classify("Action.\n\nINT. KITCHEN\n\nMore action.")).toEqual([
      "other",
      "other",
      "sceneHeading",
      "other",
      "other",
    ]);
  });

  it("rejects a heading with text directly above it", () => {
    expect(classify("Action.\nINT. KITCHEN\n\nMore.")[1]).toBe("other");
  });

  it("rejects a heading with text directly below it", () => {
    expect(classify("\nINT. KITCHEN\nAction.")[1]).toBe("other");
  });

  it("treats the start and end of the note as blank lines", () => {
    expect(classify("INT. KITCHEN")).toEqual(["sceneHeading"]);
  });

  it("treats whitespace-only lines as blank", () => {
    expect(classify("  \nINT. KITCHEN\n\t")[1]).toBe("sceneHeading");
  });
});

describe("classifyLines: Markdown regions", () => {
  it("ignores frontmatter and treats it as a boundary", () => {
    const kinds = classify("---\ntitle: The Drawer\n---\nINT. KITCHEN\n");
    expect(kinds).toEqual([
      "markdown",
      "markdown",
      "markdown",
      "sceneHeading",
      "other",
    ]);
  });

  it("only recognizes frontmatter on the first line", () => {
    expect(classify("\n---\ntitle: x\n---")).toEqual([
      "other",
      "other",
      "other",
      "other",
    ]);
  });

  it("does not treat unclosed frontmatter as frontmatter", () => {
    expect(classify("---\n\nINT. KITCHEN")[2]).toBe("sceneHeading");
  });

  it("ignores lines inside backtick code fences", () => {
    const kinds = classify("```css\n\n.container { color: red; }\n\n```");
    expect(kinds).toEqual(Array(5).fill("markdown"));
  });

  it("ignores lines inside tilde code fences", () => {
    expect(classify("~~~\nINT. KITCHEN\n~~~")).toEqual(
      Array(3).fill("markdown"),
    );
  });

  it("only closes a fence with the same character and enough length", () => {
    const kinds = classify("````\n```\n~~~~\nINT. KITCHEN\n````\n\nINT. HALL");
    expect(kinds).toEqual([
      "markdown",
      "markdown",
      "markdown",
      "markdown",
      "markdown",
      "other",
      "sceneHeading",
    ]);
  });

  it("runs an unclosed fence to the end of the note", () => {
    expect(classify("```\n\nINT. KITCHEN")).toEqual(Array(3).fill("markdown"));
  });

  it("does not open a backtick fence whose info string has a backtick", () => {
    expect(classify("``` a`b\n\nINT. KITCHEN")[2]).toBe("sceneHeading");
  });

  it("treats a code block as a boundary for the next heading", () => {
    expect(classify("```\ncode\n```\nINT. KITCHEN")[3]).toBe("sceneHeading");
  });
});
