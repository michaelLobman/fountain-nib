import { editorInfoField } from "obsidian";
import type { Plugin, TFile } from "obsidian";
import type { EditorState } from "@codemirror/state";
import { ViewPlugin } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import {
  cardHeadingColors,
  recheckBeatsNote,
} from "../editor/cardHeadingColors";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../editor/fountainDecorations";
import { isBeatsFile, isScriptFile } from "./scriptFiles";
import { onScriptStatusMayChange } from "./scriptStatus";

export function registerFountainEditor(
  plugin: Plugin,
  onScriptEditor: (doc: Document) => void,
): void {
  const { app } = plugin;
  const openViews = trackOpenViews(plugin);

  const isScriptNote = (state: EditorState): boolean =>
    isScriptFile(app, fileOf(state));
  plugin.registerEditorExtension(
    fountainEditorExtension(isScriptNote, (view) => {
      onScriptEditor(view.dom.ownerDocument);
    }),
  );

  plugin.registerEditorExtension(
    cardHeadingColors((state) => isBeatsFile(app, fileOf(state))),
  );

  onScriptStatusMayChange(plugin, (changed) => {
    for (const view of openViews) {
      if (changed && fileOf(view.state) !== changed) continue;
      view.dispatch({
        effects: [recheckScriptNote.of(null), recheckBeatsNote.of(null)],
      });
    }
  });
}

function trackOpenViews(plugin: Plugin): ReadonlySet<EditorView> {
  const views = new Set<EditorView>();
  plugin.registerEditorExtension(
    ViewPlugin.define((view) => {
      views.add(view);
      return { destroy: () => views.delete(view) };
    }),
  );
  return views;
}

function fileOf(state: EditorState): TFile | null {
  return state.field(editorInfoField, false)?.file ?? null;
}
