import { editorInfoField } from "obsidian";
import type { Plugin, TFile } from "obsidian";
import type { EditorState } from "@codemirror/state";
import { ViewPlugin } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../editor/fountainDecorations";
import { isScriptFile } from "./scriptFiles";
import { onScriptStatusMayChange } from "./scriptStatus";

export function registerFountainEditor(plugin: Plugin): void {
  const { app } = plugin;
  const openViews = trackOpenViews(plugin);

  plugin.registerEditorExtension(
    fountainEditorExtension((state) => isScriptFile(app, fileOf(state))),
  );

  onScriptStatusMayChange(plugin, () => {
    for (const view of openViews) {
      view.dispatch({ effects: recheckScriptNote.of(null) });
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
