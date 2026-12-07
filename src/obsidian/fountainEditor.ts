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

export function registerFountainEditor(plugin: Plugin): void {
  const { app } = plugin;
  const openEditors = new Set<EditorView>();

  plugin.registerEditorExtension([
    fountainEditorExtension((state) => isScriptFile(app, fileOf(state))),
    trackOpenEditors(openEditors),
  ]);

  const recheck = (shouldRecheck: (view: EditorView) => boolean): void => {
    for (const view of openEditors) {
      if (shouldRecheck(view)) {
        view.dispatch({ effects: recheckScriptNote.of(null) });
      }
    }
  };
  const recheckAll = (): void => {
    recheck(() => true);
  };

  plugin.registerEvent(
    app.metadataCache.on("changed", (file) => {
      recheck((view) => fileOf(view.state) === file);
    }),
  );
  plugin.registerEvent(app.vault.on("rename", recheckAll));
  plugin.registerEvent(app.workspace.on("file-open", recheckAll));
}

function fileOf(state: EditorState): TFile | null {
  return state.field(editorInfoField, false)?.file ?? null;
}

function trackOpenEditors(views: Set<EditorView>): ViewPlugin<object> {
  return ViewPlugin.define((view) => {
    views.add(view);
    return { destroy: () => views.delete(view) };
  });
}
