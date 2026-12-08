import { editorInfoField } from "obsidian";
import type { Plugin, TFile } from "obsidian";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../editor/fountainDecorations";
import type { OpenEditors } from "./openEditors";
import { isScriptFile } from "./scriptFiles";

export function registerFountainEditor(
  plugin: Plugin,
  openEditors: OpenEditors,
): void {
  const { app } = plugin;

  plugin.registerEditorExtension(
    fountainEditorExtension((state) => isScriptFile(app, fileOf(state))),
  );

  const recheck = (shouldRecheck: (view: EditorView) => boolean): void => {
    for (const view of openEditors.views) {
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
