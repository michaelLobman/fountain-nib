// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../../src/editor/fountainDecorations";

function openEditor(isScript: () => boolean): {
  view: EditorView;
  reports: EditorView[];
} {
  const reports: EditorView[] = [];
  const view = new EditorView({
    state: EditorState.create({
      doc: "INT. KITCHEN - NIGHT",
      extensions: fountainEditorExtension(isScript, (reported) => {
        reports.push(reported);
      }),
    }),
  });
  return { view, reports };
}

describe("fountainEditorExtension: script editor reports", () => {
  it("reports an editor showing a script note", () => {
    const { view, reports } = openEditor(() => true);
    expect(reports[0]).toBe(view);
    view.destroy();
  });

  it("doesn't report other notes until one becomes a script", () => {
    let isScript = false;
    const { view, reports } = openEditor(() => isScript);
    view.dispatch({ selection: { anchor: 1 } });
    expect(reports).toEqual([]);
    isScript = true;
    view.dispatch({ effects: recheckScriptNote.of(null) });
    expect(reports.at(-1)).toBe(view);
    view.destroy();
  });
});
