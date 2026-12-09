import { describe, expect, it } from "vitest";
import { EditorSelection, EditorState } from "@codemirror/state";
import { plainEllipsesExtension } from "../../src/editor/plainEllipses";

function createState(isScript = true, doc = "Wait.."): EditorState {
  return EditorState.create({
    doc,
    selection: EditorSelection.cursor(doc.length),
    extensions: plainEllipsesExtension(() => isScript),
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

describe("plainEllipsesExtension", () => {
  it("turns a typed ellipsis back into three periods", () => {
    const state = typeSmartEllipsis(createState());
    expect(state.doc.toString()).toBe("Wait...");
    expect(state.selection.main.head).toBe(7);
  });

  it("keeps a pasted ellipsis", () => {
    const state = typeSmartEllipsis(createState(), "input.paste");
    expect(state.doc.toString()).toBe("Wait…");
  });

  it("leaves other notes alone", () => {
    const state = typeSmartEllipsis(createState(false));
    expect(state.doc.toString()).toBe("Wait…");
  });

  it("expands every ellipsis in one insertion", () => {
    const before = createState();
    const after = before.update({
      changes: { from: 6, insert: "… and …" },
      userEvent: "input.type",
    }).state;
    expect(after.doc.toString()).toBe("Wait..... and ...");
  });
});
