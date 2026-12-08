import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../../src/editor/fountainDecorations";
import { EDIT_FIXTURE, randomEdit, seededRandom } from "../support/randomEdits";

const SCRIPT = "INT. KITCHEN - NIGHT\n\nMara slams the drawer.";

function createState(isScript: () => boolean, doc = SCRIPT): EditorState {
  return EditorState.create({
    doc,
    extensions: fountainEditorExtension(isScript),
  });
}

function decoratedRanges(
  state: EditorState,
  className: string,
): { from: number; to: number }[] {
  const ranges: { from: number; to: number }[] = [];
  for (const source of state.facet(EditorView.decorations)) {
    if (typeof source === "function") continue;
    source.between(0, state.doc.length, (from, to, decoration) => {
      const spec = decoration.spec as { class?: string };
      if (spec.class === className) ranges.push({ from, to });
    });
  }
  return ranges;
}

function decoratedLines(state: EditorState, className: string): number[] {
  return decoratedRanges(state, className).map(
    ({ from }) => state.doc.lineAt(from).number,
  );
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

  it("gives each element its own line class", () => {
    const state = createState(
      () => true,
      "MARA\n(quietly)\nWhere is it?\n\nCUT TO:\n\n>THE END<\n\n===",
    );
    expect(decoratedLines(state, "fn-character")).toEqual([1]);
    expect(decoratedLines(state, "fn-parenthetical")).toEqual([2]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([3]);
    expect(decoratedLines(state, "fn-transition")).toEqual([5]);
    expect(decoratedLines(state, "fn-centered")).toEqual([7]);
    expect(decoratedLines(state, "fn-page-break")).toEqual([9]);
  });

  it("styles FADE IN as a transition that sits flush left", () => {
    const state = createState(() => true, "FADE IN:\n\nCUT TO:");
    expect(decoratedLines(state, "fn-transition fn-fade-in")).toEqual([1]);
    expect(decoratedLines(state, "fn-transition")).toEqual([3]);
  });

  it("marks _underline_ spans in screenplay text only", () => {
    const state = createState(
      () => true,
      "She _never_ lies.\n%% _not this_ %%\n# _Nor this_",
    );
    const marks = decoratedRanges(state, "fn-underline").map(({ from, to }) =>
      state.doc.sliceString(from, to),
    );
    expect(marks).toEqual(["_never_"]);
  });

  it("marks the editor of a script note", () => {
    expect(editorClasses(createState(() => true))).toContain("fn-script");
  });

  it("does not mark the editor of other notes", () => {
    expect(editorClasses(createState(() => false))).not.toContain("fn-script");
  });
});

function editorClasses(state: EditorState): string[] {
  return state
    .facet(EditorView.editorAttributes)
    .flatMap((source) =>
      typeof source === "function" ? [] : [source.class ?? ""],
    );
}

describe("fountainEditorExtension rechecks", () => {
  it("keeps the same decorations when the script status is unchanged", () => {
    const before = createState(() => true);
    const after = before.update({ effects: recheckScriptNote.of(null) }).state;
    const [beforeSet] = before.facet(EditorView.decorations);
    const [afterSet] = after.facet(EditorView.decorations);
    expect(afterSet).toBe(beforeSet);
  });
});

function allDecorations(state: EditorState): string[] {
  const found: string[] = [];
  for (const source of state.facet(EditorView.decorations)) {
    if (typeof source === "function") continue;
    source.between(0, state.doc.length, (from, to, decoration) => {
      const spec = decoration.spec as { class?: string };
      found.push(`${String(from)}-${String(to)} ${spec.class ?? ""}`);
    });
  }
  return found;
}

describe("fountainEditorExtension edits", () => {
  it.each([1, 2, 3, 4, 5])(
    "matches styling from scratch after random edits (seed %i)",
    (seed) => {
      const random = seededRandom(seed);
      let state = createState(() => true, EDIT_FIXTURE);
      for (let step = 0; step < 300; step++) {
        const changes = randomEdit(state.doc.toString(), random);
        state = state.update({ changes }).state;
        expect(
          allDecorations(state),
          `seed ${String(seed)}, step ${String(step)}`,
        ).toEqual(
          allDecorations(createState(() => true, state.doc.toString())),
        );
      }
    },
  );

  it("matches styling from scratch after several changes at once", () => {
    const random = seededRandom(6);
    let state = createState(() => true, EDIT_FIXTURE);
    for (let step = 0; step < 100; step++) {
      const text = state.doc.toString();
      const first = randomEdit(text, random);
      const second = randomEdit(text, random);
      const [a, b] = [first, second].sort((x, y) => x.from - y.from);
      if (!a || !b || a.to > b.from) continue;
      state = state.update({ changes: [a, b] }).state;
      expect(allDecorations(state), `step ${String(step)}`).toEqual(
        allDecorations(createState(() => true, state.doc.toString())),
      );
    }
  });
});
