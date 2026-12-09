import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { typedPunctuationExtension } from "../../src/editor/typedPunctuation";

function createState(doc: string, isScript = true): EditorState {
  return EditorState.create({
    doc,
    selection: EditorSelection.cursor(doc.length),
    extensions: typedPunctuationExtension(() => isScript),
  });
}

/** iOS replaces the two typed periods and the third with one character. */
function typeSmartEllipsis(state: EditorState, userEvent = "input.type") {
  const end = state.doc.length;
  return state.update({
    changes: { from: end - 2, to: end, insert: "…" },
    selection: EditorSelection.cursor(end - 1),
    userEvent,
  }).state;
}

function type(state: EditorState, text: string, userEvent = "input.type") {
  const end = state.doc.length;
  return state.update({
    changes: { from: end, insert: text },
    selection: EditorSelection.cursor(end + text.length),
    userEvent,
  }).state;
}

describe("typedPunctuationExtension", () => {
  describe("ellipses", () => {
    it("turns a typed ellipsis back into three periods", () => {
      const state = typeSmartEllipsis(createState("Wait.."));
      expect(state.doc.toString()).toBe("Wait...");
      expect(state.selection.main.head).toBe(7);
    });

    it("keeps a pasted ellipsis", () => {
      const state = typeSmartEllipsis(createState("Wait.."), "input.paste");
      expect(state.doc.toString()).toBe("Wait…");
    });

    it("leaves other notes alone", () => {
      const state = typeSmartEllipsis(createState("Wait..", false));
      expect(state.doc.toString()).toBe("Wait…");
    });

    it("expands every ellipsis in one insertion", () => {
      const state = type(createState("Wait"), "… and …");
      expect(state.doc.toString()).toBe("Wait... and ...");
    });
  });

  describe("dashes", () => {
    /** iOS replaces the typed hyphen and the one before it with an em dash. */
    function typeSmartDash(state: EditorState, userEvent = "input.type") {
      const end = state.doc.length;
      return state.update({
        changes: { from: end - 1, to: end, insert: "\u2014" },
        selection: EditorSelection.cursor(end),
        userEvent,
      }).state;
    }

    it("turns a typed em dash back into two hyphens", () => {
      const state = typeSmartDash(createState("I told you not to-"));
      expect(state.doc.toString()).toBe("I told you not to--");
      expect(state.selection.main.head).toBe(19);
    });

    it("keeps two typed hyphens", () => {
      const state = type(type(createState("Wait"), "-"), "-");
      expect(state.doc.toString()).toBe("Wait--");
    });

    it("keeps a pasted em dash", () => {
      const state = typeSmartDash(createState("Wait-"), "input.paste");
      expect(state.doc.toString()).toBe("Wait\u2014");
    });

    it("leaves other notes alone", () => {
      const state = typeSmartDash(createState("Wait-", false));
      expect(state.doc.toString()).toBe("Wait\u2014");
    });
  });
});
