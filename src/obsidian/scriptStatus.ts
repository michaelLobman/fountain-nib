import type { Plugin, TAbstractFile } from "obsidian";

export type ScriptStatusListener = (file: TAbstractFile | null) => void;

export function onScriptStatusMayChange(
  plugin: Plugin,
  listener: ScriptStatusListener,
): void {
  const { app } = plugin;
  plugin.registerEvent(
    app.vault.on("rename", (file) => {
      listener(file);
    }),
  );
  plugin.registerEvent(
    app.workspace.on("file-open", () => {
      listener(null);
    }),
  );
  plugin.registerEvent(
    app.metadataCache.on("changed", (file) => {
      listener(file);
    }),
  );
}
