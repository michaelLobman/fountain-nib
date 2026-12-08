// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { classifyLines } from "../../src/fountain/classify";
import type { ClassifiedLine, LineKind } from "../../src/fountain/classify";
import {
  sectionScriptLines,
  styleScriptSection,
} from "../../src/reading/scriptSection";

function linesOf(...kinds: LineKind[]): ClassifiedLine[] {
  return kinds.map((kind) => ({ kind, text: "" }));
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

describe("styleScriptSection", () => {
  it("classes a single-element paragraph", () => {
    const element = section("<p>CUT TO:</p>");
    styleScriptSection(element, linesOf("transition"));
    expect(element.querySelector("p")?.className).toBe("fn-transition");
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
    const html = "<p>MARA Where is it?</p>";
    const element = section(html);
    styleScriptSection(element, linesOf("character", "dialogue"));
    expect(element.innerHTML).toBe(html);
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
    expect(element.querySelector("p")?.className).toBe(
      "fn-transition fn-fade-in",
    );
  });

  it("does nothing for action or Markdown-only sections", () => {
    const html = "<p>Mara slams the drawer.</p>";
    const action = section(html);
    styleScriptSection(action, linesOf("action"));
    expect(action.innerHTML).toBe(html);

    const heading = section("<h1>Act one</h1>");
    styleScriptSection(heading, linesOf());
    expect(heading.innerHTML).toBe("<h1>Act one</h1>");
  });

  it("underlines emphasis written with underscores, not asterisks", () => {
    const element = section(
      "<p>She <em>really</em> means it, <em>really</em>.</p>",
    );
    styleScriptSection(element, [
      { kind: "action", text: "She *really* means it, _really_." },
    ]);
    const emphasis = Array.from(element.querySelectorAll("em"));
    expect(emphasis.map((em) => em.className)).toEqual(["", "fn-underline"]);
  });

  it("matches underlines that contain other emphasis", () => {
    const element = section("<p><em><strong>now</strong></em></p>");
    styleScriptSection(element, [{ kind: "action", text: "_**now**_" }]);
    expect(element.querySelector("em")?.className).toBe("fn-underline");
  });
});
