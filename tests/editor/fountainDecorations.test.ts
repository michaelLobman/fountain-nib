import { describe, expect, it } from "vitest";
import { Compartment, EditorState } from "@codemirror/state";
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

  it("marks /* boneyard */ and [[note]] text, inline and across lines", () => {
    const state = createState(
      () => true,
      "Mara /* slowly */ waits.\n\n/* cut\nBOB\nHi. */\n\n%% note %%\n\nGo [[faster]].",
    );
    const marks = decoratedRanges(state, "fn-unprinted").map(({ from, to }) =>
      state.doc.sliceString(from, to),
    );
    expect(marks).toEqual([
      "/* slowly */",
      "/* cut",
      "BOB",
      "Hi. */",
      "[[faster]]",
    ]);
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

describe("fountainEditorExtension: name awaiting dialogue", () => {
  function typedAt(doc: string, cursor: number): EditorState {
    return createState(() => true, doc).update({
      selection: { anchor: cursor },
    }).state;
  }

  it("styles a name as a character while the cursor waits under it", () => {
    const doc = "Action.\n\nMATT\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-character")).toEqual([3]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([4]);
  });

  it("does the same for a known name typed in lowercase", () => {
    const doc = "MATT\nHi.\n\nMatt\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-character")).toEqual([1, 4]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([2, 5]);
  });

  it("styles a forced name waiting for dialogue", () => {
    const doc = "\n@McCLANE\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-character")).toEqual([2]);
  });

  it("drops the styling once the cursor leaves", () => {
    const doc = "Action.\n\nMATT\n";
    const state = typedAt(doc, 0);
    expect(decoratedLines(state, "fn-character")).toEqual([]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([]);
  });

  it("ignores an unknown lowercase name", () => {
    const doc = "\nMatt\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-character")).toEqual([]);
  });

  it("leaves a scene heading alone", () => {
    const doc = "\nINT. KITCHEN\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-scene-heading")).toEqual([2]);
    expect(decoratedLines(state, "fn-character")).toEqual([]);
  });

  it("needs a blank line above the name", () => {
    const doc = "Action.\nMATT\n";
    const state = typedAt(doc, doc.length);
    expect(decoratedLines(state, "fn-character")).toEqual([]);
  });

  it("follows the cursor as the dialogue is typed", () => {
    const doc = "\nMATT\n";
    const state = typedAt(doc, doc.length).update({
      changes: { from: doc.length, insert: "H" },
      selection: { anchor: doc.length + 1 },
    }).state;
    expect(decoratedLines(state, "fn-character")).toEqual([2]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([3]);
  });
});

describe("fountainEditorExtension: capitals while typing", () => {
  function cursorAt(doc: string, cursor: number): EditorState {
    return createState(() => true, doc).update({
      selection: { anchor: cursor },
    }).state;
  }

  function pendingText(state: EditorState): string[] {
    return decoratedRanges(state, "fn-pending-capitals").map(({ from, to }) =>
      state.doc.sliceString(from, to),
    );
  }

  it.each([
    ["\nint. kitchen", "int. kitchen"],
    ["Action.\n\ncut to:", "cut to:"],
    ["fade in:", "fade in:"],
  ])("shows %j in capitals while the cursor is on it", (doc, text) => {
    expect(pendingText(cursorAt(doc, doc.length))).toEqual([text]);
  });

  it("shows a known name retyped above its dialogue in capitals", () => {
    const doc = "MATT\nHi.\n\nmatt\nYo.";
    expect(pendingText(cursorAt(doc, 14))).toEqual(["matt"]);
  });

  it("shows the line as typed once the cursor leaves", () => {
    expect(pendingText(cursorAt("int. kitchen\n\nAction.", 20))).toEqual([]);
  });

  it("skips the parts Enter keeps as typed", () => {
    const doc = "int. [[kitchen]] - night";
    expect(pendingText(cursorAt(doc, doc.length))).toEqual([
      "int. ",
      " - night",
    ]);
  });

  it("leaves lines already in capitals, forced names, and action alone", () => {
    for (const doc of ["INT. KITCHEN", "\n@McClane\nHi.", "Mara waits."]) {
      expect(pendingText(cursorAt(doc, 3))).toEqual([]);
    }
  });
});

describe("fountainEditorExtension in an open editor", () => {
  it("styles an editor that was open before the plugin loaded", () => {
    const plugin = new Compartment();
    const before = EditorState.create({
      doc: SCRIPT,
      extensions: plugin.of([]),
    });
    const after = before.update({
      effects: plugin.reconfigure(fountainEditorExtension(() => true)),
    }).state;
    expect(decoratedLines(after, "fn-scene-heading")).toEqual([1]);
  });

  it("unstyles an open editor when the plugin unloads", () => {
    const plugin = new Compartment();
    const before = EditorState.create({
      doc: SCRIPT,
      extensions: plugin.of(fountainEditorExtension(() => true)),
    });
    const after = before.update({ effects: plugin.reconfigure([]) }).state;
    expect(decoratedLines(after, "fn-scene-heading")).toEqual([]);
  });
});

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

describe("fountainEditorExtension: capitals on Enter", () => {
  function pressEnter(doc: string, userEvent = "input"): EditorState {
    return createState(() => true, doc).update({
      changes: { from: doc.length, insert: "\n" },
      selection: { anchor: doc.length + 1 },
      userEvent,
    }).state;
  }

  it("capitalizes a scene heading and leaves a blank line under it", () => {
    const state = pressEnter("\nint. office - night");
    expect(state.doc.toString()).toBe("\nINT. OFFICE - NIGHT\n\n");
    expect(state.selection.main.head).toBe(state.doc.length);
  });

  it("leaves a blank line under a heading or transition already in capitals", () => {
    for (const line of [
      "INT. OFFICE - NIGHT",
      "CUT TO:",
      "cut to:",
      "FADE IN:",
    ]) {
      const state = pressEnter(`\n${line}`);
      expect(state.doc.toString()).toBe(`\n${line.toUpperCase()}\n\n`);
      expect(state.selection.main.head).toBe(state.doc.length);
    }
  });

  it("keeps the heading a heading once text is typed under it", () => {
    let state = pressEnter("\nint. office");
    state = state.update({
      changes: { from: state.doc.length, insert: "Mara waits." },
      userEvent: "input.type",
    }).state;
    expect(state.doc.toString()).toBe("\nINT. OFFICE\n\nMara waits.");
    expect(decoratedLines(state, "fn-scene-heading")).toEqual([2]);
  });

  it("capitalizes an ending and leaves a blank line under it", () => {
    const state = pressEnter("Mara leaves.\n\nfade out.");
    expect(state.doc.toString()).toBe("Mara leaves.\n\nFADE OUT.\n\n");
  });

  it("adds no blank line after THE END", () => {
    const state = pressEnter("FADE OUT.\n\nthe end.");
    expect(state.doc.toString()).toBe("FADE OUT.\n\nTHE END.\n");
  });

  it("removes the quote marker Obsidian carries onto the next line", () => {
    function pressQuotedEnter(doc: string): EditorState {
      return createState(() => true, doc).update({
        changes: { from: doc.length, insert: "\n> " },
        selection: { anchor: doc.length + 3 },
        userEvent: "input",
      }).state;
    }
    const transition = pressQuotedEnter("Mara leaves.\n\n>burn to white.");
    expect(transition.doc.toString()).toBe(
      "Mara leaves.\n\n>BURN TO WHITE.\n\n",
    );
    expect(transition.selection.main.head).toBe(transition.doc.length);
    const centered = pressQuotedEnter("\n>Intermission<");
    expect(centered.doc.toString()).toBe("\n>Intermission<\n");
    expect(centered.selection.main.head).toBe(centered.doc.length);
  });

  it("keeps the quote marker after a quote that isn't a script element", () => {
    const doc = "MARA\n>Hi.";
    const state = createState(() => true, doc).update({
      changes: { from: doc.length, insert: "\n> " },
      userEvent: "input",
    }).state;
    expect(state.doc.toString()).toBe("MARA\n>Hi.\n> ");
  });

  it("adds no blank line after a name or action", () => {
    for (const doc of ["MIKE\nHi.\n\nmike", "\nMara waits."]) {
      const state = pressEnter(doc);
      expect(state.doc.toString().endsWith("\n\n")).toBe(false);
    }
  });

  it("capitalizes a known name, and keeps it styled as a character", () => {
    const state = pressEnter("MIKE\nHi.\n\nmike");
    expect(state.doc.toString()).toBe("MIKE\nHi.\n\nMIKE\n");
    expect(decoratedLines(state, "fn-character")).toEqual([1, 4]);
    expect(decoratedLines(state, "fn-dialogue")).toEqual([2, 5]);
  });

  it("counts an Enter that trims trailing spaces", () => {
    const doc = "\nint. office  ";
    const state = createState(() => true, doc).update({
      changes: { from: 12, to: doc.length, insert: "\n" },
      userEvent: "input",
    }).state;
    expect(state.doc.toString()).toBe("\nINT. OFFICE\n\n");
  });

  it("makes the newline and the capitals one change, so one undo reverts both", () => {
    const doc = "\nint. office";
    const start = createState(() => true, doc);
    const transaction = start.update({
      changes: { from: doc.length, insert: "\n" },
      userEvent: "input",
    });
    const undone = transaction.changes
      .invert(start.doc)
      .apply(transaction.state.doc);
    expect(undone.toString()).toBe(doc);
  });

  it("leaves pasted text, other notes, and Enter mid-line alone", () => {
    expect(pressEnter("\nint. office", "input.paste").doc.toString()).toBe(
      "\nint. office\n",
    );
    const other = createState(() => false, "\nint. office").update({
      changes: { from: 12, insert: "\n" },
      userEvent: "input",
    }).state;
    expect(other.doc.toString()).toBe("\nint. office\n");
    const midLine = createState(() => true, "\nint. office").update({
      changes: { from: 5, insert: "\n" },
      userEvent: "input",
    }).state;
    expect(midLine.doc.toString()).toBe("\nint.\n office");
  });
});
