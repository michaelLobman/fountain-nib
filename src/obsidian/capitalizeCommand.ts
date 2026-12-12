import { Notice } from "obsidian";
import type { Editor, Plugin } from "obsidian";
import { capitalizationSummary, capitalizeScript } from "../fountain/capitals";
import { NOTICE_DURATION_MS } from "./notices";
import { isScriptFile } from "./scriptFiles";

export function registerCapitalizeCommand(plugin: Plugin): void {
  const { app } = plugin;
  plugin.addCommand({
    id: "capitalize-script",
    name: "Capitalize scene headings, transitions, and character names",
    editorCheckCallback: (checking, editor, context) => {
      if (!context.file || !isScriptFile(app, context.file)) return false;
      if (!checking) capitalizeEditor(editor);
      return true;
    },
  });
}

function capitalizeEditor(editor: Editor): void {
  const lines = Array.from({ length: editor.lineCount() }, (_, line) =>
    editor.getLine(line),
  );
  const capitalizations = capitalizeScript(lines);
  if (capitalizations.length > 0) {
    editor.transaction({
      changes: capitalizations.map(({ index, text }) => ({
        from: { line: index, ch: 0 },
        to: { line: index, ch: lines[index]?.length ?? 0 },
        text,
      })),
    });
  }
  new Notice(capitalizationSummary(capitalizations), NOTICE_DURATION_MS.result);
}
