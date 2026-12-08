import { editorInfoField } from "obsidian";
import type { Editor, Plugin } from "obsidian";
import { ViewPlugin } from "@codemirror/view";
import type { EditorView } from "@codemirror/view";

export interface OpenEditors {
  readonly views: ReadonlySet<EditorView>;
  viewFor(editor: Editor): EditorView | null;
}

export function registerOpenEditors(plugin: Plugin): OpenEditors {
  const views = new Set<EditorView>();
  plugin.registerEditorExtension(
    ViewPlugin.define((view) => {
      views.add(view);
      return { destroy: () => views.delete(view) };
    }),
  );
  return {
    views,
    viewFor: (editor) =>
      [...views].find(
        (view) => view.state.field(editorInfoField, false)?.editor === editor,
      ) ?? null,
  };
}
