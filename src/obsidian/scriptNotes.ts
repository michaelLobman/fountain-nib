/**
 * Connects the script-note rules to Obsidian: reads a file's path and cached
 * frontmatter, and keeps open editors' styling in step when a note is renamed,
 * moved, or has its frontmatter changed.
 */
import { editorInfoField } from "obsidian";
import type { App, Plugin, TFile } from "obsidian";
import type { EditorState } from "@codemirror/state";
import { ViewPlugin } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";
import { isScriptNote } from "../scripts/scriptNote";
import {
  fountainEditorExtension,
  recheckScriptNote,
} from "../editor/fountainDecorations";

/** Whether `file` is a script note. Shared by every feature (styling, export, synonyms). */
export function isScriptFile(app: App, file: TFile | null): boolean {
  if (!file) return false;
  return isScriptNote({
    path: file.path,
    frontmatter: app.metadataCache.getFileCache(file)?.frontmatter,
  });
}

/**
 * Registers Fountain styling for script notes, plus the events that can change
 * whether an open note is one without its text changing.
 */
export function registerFountainEditor(plugin: Plugin): void {
  const { app } = plugin;
  const openEditors = new Set<EditorView>();

  const isScriptNoteState = (state: EditorState): boolean =>
    isScriptFile(app, fileOf(state));

  plugin.registerEditorExtension([
    fountainEditorExtension(isScriptNoteState),
    trackOpenEditors(openEditors),
  ]);

  const recheck = (shouldRecheck: (view: EditorView) => boolean): void => {
    for (const view of openEditors) {
      if (shouldRecheck(view)) {
        view.dispatch({ effects: recheckScriptNote.of(null) });
      }
    }
  };

  // Frontmatter is parsed after the text changes, so `fountain: false` takes
  // effect once the cache catches up, not on the keystroke itself.
  plugin.registerEvent(
    app.metadataCache.on("changed", (file) => {
      recheck((view) => fileOf(view.state) === file);
    }),
  );
  // Renaming or moving a folder moves every note inside it, so recheck all.
  const recheckAll = (): void => {
    recheck(() => true);
  };
  plugin.registerEvent(app.vault.on("rename", recheckAll));
  // A leaf can switch to another note while keeping its editor.
  plugin.registerEvent(app.workspace.on("file-open", recheckAll));
}

function fileOf(state: EditorState): TFile | null {
  return state.field(editorInfoField, false)?.file ?? null;
}

/** Keeps `views` in sync with the editors that currently exist. */
function trackOpenEditors(views: Set<EditorView>): ViewPlugin<object> {
  return ViewPlugin.define((view) => {
    views.add(view);
    return { destroy: () => views.delete(view) };
  });
}
