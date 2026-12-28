import type { Plugin } from "obsidian";
import { isMarkdownPath } from "../fountain/noteProperties";
import { scriptPropertyKey } from "../fountain/scriptNote";
import { setCheckboxProperty, isScriptFile } from "./scriptFiles";

export function registerMakeScriptCommand(plugin: Plugin): void {
  const { app } = plugin;
  plugin.addCommand({
    id: "make-script",
    name: "Make this note a script",
    checkCallback: (checking) => {
      const file = app.workspace.getActiveFile();
      if (!file || !isMarkdownPath(file.path)) return false;
      if (isScriptFile(app, file)) return false;
      if (!checking)
        void setCheckboxProperty(app, file, scriptPropertyKey, "a script");
      return true;
    },
  });
}
