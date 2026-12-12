// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { classifyLines } from "../../src/fountain/classify";
import type { ClassifiedLine, LineKind } from "../../src/fountain/classify";
import {
  blankLinesAbove,
  sectionScriptLines,
  spaceScriptSection,
  styleScriptSection,
} from "../../src/reading/scriptSection";
import { installObsidianDomHelpers } from "../support/obsidianDom";

installObsidianDomHelpers();

function linesOf(...kinds: LineKind[]): ClassifiedLine[] {
  return kinds.map((kind) => scriptLine(kind, ""));
}

function scriptLine(kind: LineKind, text: string): ClassifiedLine {
  return { kind, text, printText: text, unprinted: [] };
}

function classesOf(element: Element | null | undefined): string[] {
  return Array.from(element?.classList ?? []).filter(
    (name) => name !== "fn-script-text",
  );
}

function section(html: string): HTMLElement {
  const element = document.createElement("div");
  element.innerHTML = html;
  return element;
}

describe("sectionScriptLines", () => {
  const lines = classifyLines([
    "INT. KITCHEN - NIGHT",
    "",
    "MARA",
    "(quietly)",
    "Where is it?",
    "",
    "CUT TO:",
  ]);

  const kindsOf = (lineStart: number, lineEnd: number): LineKind[] =>
    sectionScriptLines(lines, { lineStart, lineEnd }).map((line) => line.kind);

  it("returns a section's script lines", () => {
    expect(kindsOf(2, 4)).toEqual(["character", "parenthetical", "dialogue"]);
  });

  it("leaves out blank lines", () => {
    expect(kindsOf(0, 1)).toEqual(["sceneHeading"]);
  });
});

describe("blankLinesAbove", () => {
  const lines = classifyLines([
    "FADE IN:",
    "",
    "",
    "",
    "INT. KITCHEN - NIGHT",
    "",
    "Mara waits.",
  ]);

  it("counts every blank line above a section", () => {
    expect(blankLinesAbove(lines, { lineStart: 4, lineEnd: 4 })).toBe(3);
    expect(blankLinesAbove(lines, { lineStart: 6, lineEnd: 6 })).toBe(1);
  });

  it("counts blank lines the section itself starts with", () => {
    expect(blankLinesAbove(lines, { lineStart: 2, lineEnd: 4 })).toBe(3);
  });

  it("counts none at the start of the note", () => {
    expect(blankLinesAbove(lines, { lineStart: 0, lineEnd: 0 })).toBe(0);
  });
});

describe("spaceScriptSection", () => {
  it("marks the section and records its blank lines", () => {
    const element = section("<p>INT. KITCHEN - NIGHT</p>");
    spaceScriptSection(element, 2);
    expect(element.classList.contains("fn-script-block")).toBe(true);
    expect(element.style.getPropertyValue("--fn-blank-lines-above")).toBe("2");
  });
});

describe("styleScriptSection", () => {
  it("classes a single-element paragraph", () => {
    const element = section("<p>CUT TO:</p>");
    styleScriptSection(element, linesOf("transition"));
    expect(classesOf(element.querySelector("p"))).toEqual(["fn-transition"]);
  });

  it("splits a mixed paragraph into one element per line", () => {
    const element = section(
      "<p>MARA<br>\n(quietly)<br>\nWhere is <em>it</em>?</p>",
    );
    styleScriptSection(
      element,
      linesOf("character", "parenthetical", "dialogue"),
    );
    const lines = Array.from(element.querySelectorAll("p > span.fn-line"));
    expect(lines.map((line) => line.className)).toEqual([
      "fn-line fn-character",
      "fn-line fn-parenthetical",
      "fn-line fn-dialogue",
    ]);
    expect(lines[2]?.innerHTML.trim()).toBe("Where is <em>it</em>?");
    expect(element.querySelector("br")).toBeNull();
  });

  it("leaves a mixed paragraph alone when its lines don't match", () => {
    const element = section("<p>MARA Where is it?</p>");
    styleScriptSection(element, linesOf("character", "dialogue"));
    expect(classesOf(element.querySelector("p"))).toEqual([]);
    expect(element.querySelector("span")).toBeNull();
  });

  it("classes a blockquote holding centered text or a transition", () => {
    const element = section("<blockquote><p>SMASH CUT TO:</p></blockquote>");
    styleScriptSection(element, linesOf("transition"));
    expect(element.querySelector("blockquote")?.className).toBe(
      "fn-transition",
    );
  });

  it("gives FADE IN both transition classes", () => {
    const element = section("<p>FADE IN:</p>");
    styleScriptSection(element, linesOf("fadeIn"));
    expect(classesOf(element.querySelector("p"))).toEqual([
      "fn-transition",
      "fn-fade-in",
    ]);
  });

  it("does nothing for action or Markdown-only sections", () => {
    const action = section("<p>Mara slams the drawer.</p>");
    styleScriptSection(action, linesOf("action"));
    expect(classesOf(action.querySelector("p"))).toEqual([]);

    const heading = section("<h1>Act one</h1>");
    styleScriptSection(heading, linesOf());
    expect(heading.innerHTML).toBe("<h1>Act one</h1>");
  });

  it("underlines emphasis written with underscores, not asterisks", () => {
    const element = section(
      "<p>She <em>really</em> means it, <em>really</em>.</p>",
    );
    styleScriptSection(element, [
      scriptLine("action", "She *really* means it, _really_."),
    ]);
    const emphasis = Array.from(element.querySelectorAll("em"));
    expect(emphasis.map((em) => em.className)).toEqual(["", "fn-underline"]);
  });

  it("matches underlines that contain other emphasis", () => {
    const element = section("<p><em><strong>now</strong></em></p>");
    styleScriptSection(element, [scriptLine("action", "_**now**_")]);
    expect(element.querySelector("em")?.className).toBe("fn-underline");
  });

  it("keeps matching after an emphasis span that wasn't rendered", () => {
    const element = section("<p>She <em>never</em> lies, <em>really</em>.</p>");
    styleScriptSection(element, [
      scriptLine("action", "She *gone* _never_ lies, _really_."),
    ]);
    const emphasis = Array.from(element.querySelectorAll("em"));
    expect(emphasis.map((em) => em.className)).toEqual([
      "fn-underline",
      "fn-underline",
    ]);
  });

  it("keeps runs of spaces, without turning line ends into blank lines", () => {
    const element = section("<p>MARA<br>\nWhere  is it?</p>");
    styleScriptSection(element, linesOf("character", "dialogue"));
    const paragraph = element.querySelector("p");
    expect(paragraph?.classList.contains("fn-script-text")).toBe(true);
    expect(paragraph?.textContent).toBe("MARAWhere  is it?");
  });

  it("turns line ends joined without a break into spaces", () => {
    const element = section("<p>Mara slams\nthe drawer.</p>");
    styleScriptSection(element, linesOf("action", "action"));
    expect(element.querySelector("p")?.textContent).toBe(
      "Mara slams the drawer.",
    );
  });
});
