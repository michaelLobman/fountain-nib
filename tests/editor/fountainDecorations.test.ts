import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../../src/editor/fountainDecorations";

const SCRIPT = "INT. KITCHEN - NIGHT\n\nMara slams the drawer.";

function createState(isScript: () => boolean): EditorState {
  return EditorState.create({
    doc: SCRIPT,
    extensions: fountainEditorExtension(isScript),
  });
}

/** Line-start positions that carry a decoration with the given class. */
function decoratedLines(state: EditorState, className: string): number[] {
  const lines: number[] = [];
  for (const source of state.facet(EditorView.decorations)) {
    const set: DecorationSet =
      typeof source === "function" ? source(null as never) : source;
    set.between(0, state.doc.length, (from, _to, decoration) => {
      const spec = decoration.spec as { class?: string };
      if (spec.class === className) lines.push(state.doc.lineAt(from).number);
    });
  }
  return lines;
}

describe("fountainEditorExtension", () => {
  it("styles script notes", () => {
    const state = createState(() => true);
    expect(decoratedLines(state, "fn-scene-heading")).toEqual([1]);
  });

  it("leaves other notes unstyled", () => {
    const state = createState(() => false);
    expect(decoratedLines(state, "fn-scene-heading")).toEqual([]);
  });

  it("restyles when a recheck finds the note became a script", () => {
    let isScript = false;
    const before = createState(() => isScript);
    isScript = true;
    const after = before.update({
      effects: recheckScriptNote.of(null),
    }).state;
    expect(decoratedLines(after, "fn-scene-heading")).toEqual([1]);
  });

  it("removes styling when a recheck finds the note opted out", () => {
    let isScript = true;
    const before = createState(() => isScript);
    isScript = false;
    const after = before.update({
      effects: recheckScriptNote.of(null),
    }).state;
    expect(decoratedLines(after, "fn-scene-heading")).toEqual([]);
  });

  it("ignores a predicate change until a recheck or edit", () => {
    let isScript = true;
    const before = createState(() => isScript);
    isScript = false;
    const after = before.update({ selection: { anchor: 1 } }).state;
    expect(decoratedLines(after, "fn-scene-heading")).toEqual([1]);
  });
});
