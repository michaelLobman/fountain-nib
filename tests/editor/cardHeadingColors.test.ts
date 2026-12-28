import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  cardHeadingColors,
  recheckBeatsNote,
} from "../../src/editor/cardHeadingColors";

const NOTE = "---\nbeats: true\n---\n## One %%orange%%\nText\n## Two\n";

function createState(isBeats: () => boolean, doc = NOTE): EditorState {
  return EditorState.create({ doc, extensions: cardHeadingColors(isBeats) });
}

function coloredLines(state: EditorState): [number, string][] {
  const lines: [number, string][] = [];
  for (const source of state.facet(EditorView.decorations)) {
    if (typeof source === "function") continue;
    source.between(0, state.doc.length, (from, _to, decoration) => {
      const spec = decoration.spec as {
        attributes?: Record<string, string>;
      };
      const color = spec.attributes?.["data-fn-card-color"];
      if (color) lines.push([state.doc.lineAt(from).number, color]);
    });
  }
  return lines;
}

describe("cardHeadingColors", () => {
  it("colors each card heading in a beats note by its marker", () => {
    expect(coloredLines(createState(() => true))).toEqual([
      [4, "orange"],
      [6, "sky"],
    ]);
  });

  it("leaves other notes alone", () => {
    expect(coloredLines(createState(() => false))).toEqual([]);
  });

  it("colors a heading typed into a board with none yet", () => {
    const state = createState(() => true, "---\nbeats: true\n---\n");
    const typed = state.update({
      changes: { from: state.doc.length, insert: "## New %%green%%" },
    }).state;
    expect(coloredLines(typed)).toEqual([[4, "green"]]);
  });

  it("starts coloring when the note becomes a board", () => {
    let isBeats = false;
    const state = createState(() => isBeats);
    isBeats = true;
    const rechecked = state.update({
      effects: recheckBeatsNote.of(null),
    }).state;
    expect(coloredLines(rechecked)).toHaveLength(2);
  });
});
