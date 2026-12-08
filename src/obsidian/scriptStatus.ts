import type { Plugin } from "obsidian";

export function onScriptStatusMayChange(
  plugin: Plugin,
  listener: () => void,
): void {
  const { app } = plugin;
  plugin.registerEvent(app.vault.on("rename", listener));
  plugin.registerEvent(app.workspace.on("file-open", listener));
  plugin.registerEvent(app.metadataCache.on("changed", listener));
}
