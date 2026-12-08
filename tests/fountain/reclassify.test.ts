import { describe, expect, it } from "vitest";
import { classifyScript } from "../../src/fountain/classify";
import type { ClassifiedScript } from "../../src/fountain/classify";
import { reclassify } from "../../src/fountain/reclassify";
import type { LineChange, LineSource } from "../../src/fountain/reclassify";
import {
  EDIT_FIXTURE,
  applyEdit,
  randomEdit,
  seededRandom,
} from "../support/randomEdits";
import type { TextEdit } from "../support/randomEdits";
import { longScript } from "../support/longScript";

function lineSource(text: string): LineSource {
  const lines = text.split("\n");
  return { lineCount: lines.length, line: (index) => lines[index] ?? "" };
}

function lineIndexAt(text: string, position: number): number {
  return text.slice(0, position).split("\n").length - 1;
}

function lineChange(before: string, after: string, edit: TextEdit): LineChange {
  return {
    from: lineIndexAt(before, edit.from),
    newTo: lineIndexAt(after, edit.from + edit.insert.length),
  };
}

function edited(
  script: ClassifiedScript,
  before: string,
  edit: TextEdit,
): { text: string; result: ReturnType<typeof reclassify> } {
  const text = applyEdit(before, edit);
  const result = reclassify(
    script,
    lineSource(text),
    lineChange(before, text, edit),
  );
  return { text, result };
}

describe("reclassify", () => {
  it.each([1, 2, 3, 4, 5])(
    "matches classifying from scratch after random edits (seed %i)",
    (seed) => {
      const random = seededRandom(seed);
      let text = EDIT_FIXTURE;
      let script = classifyScript(text.split("\n"));
      for (let step = 0; step < 300; step++) {
        const edit = randomEdit(text, random);
        const next = edited(script, text, edit);
        text = next.text;
        script = next.result.script;
        expect(script, `seed ${String(seed)}, step ${String(step)}`).toEqual(
          classifyScript(text.split("\n")),
        );
      }
    },
  );

  it("restyles only the speech being typed in", () => {
    const text = longScript(20);
    const position = text.indexOf("Where is it?", text.length / 2);
    const { result } = edited(classifyScript(text.split("\n")), text, {
      from: position,
      to: position,
      insert: "x",
    });
    expect(result.to - result.from).toBeLessThan(10);
  });

  it("restyles everything after a newly opened comment", () => {
    const text = longScript(20);
    const position = text.indexOf("Where is it?", text.length / 2);
    const { text: after, result } = edited(
      classifyScript(text.split("\n")),
      text,
      { from: position, to: position, insert: "/*" },
    );
    expect(result.to).toBe(after.split("\n").length - 1);
  });

  it("restyles the whole script after an edit to the title page", () => {
    const position = EDIT_FIXTURE.indexOf("Author");
    const { result } = edited(
      classifyScript(EDIT_FIXTURE.split("\n")),
      EDIT_FIXTURE,
      { from: position, to: position, insert: "x" },
    );
    expect(result.from).toBe(0);
  });
});
