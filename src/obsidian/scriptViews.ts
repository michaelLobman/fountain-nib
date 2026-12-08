import { MarkdownView } from "obsidian";
import type { Plugin } from "obsidian";
import { isScriptFile } from "./scriptFiles";

const SCRIPT_VIEW_CLASS = "fn-script-view";

export function registerScriptViewClass(plugin: Plugin): void {
  const { app } = plugin;

  const markScriptViews = (): void => {
    for (const view of markdownViews(plugin)) {
      view.containerEl.classList.toggle(
        SCRIPT_VIEW_CLASS,
        isScriptFile(app, view.file),
      );
    }
  };

  app.workspace.onLayoutReady(markScriptViews);
  plugin.registerEvent(app.workspace.on("layout-change", markScriptViews));
  plugin.registerEvent(app.workspace.on("file-open", markScriptViews));
  plugin.registerEvent(app.vault.on("rename", markScriptViews));
  plugin.registerEvent(app.metadataCache.on("changed", markScriptViews));
  plugin.register(() => {
    for (const view of markdownViews(plugin)) {
      view.containerEl.classList.remove(SCRIPT_VIEW_CLASS);
    }
  });
}

function markdownViews(plugin: Plugin): MarkdownView[] {
  return plugin.app.workspace
    .getLeavesOfType("markdown")
    .map((leaf) => leaf.view)
    .filter((view): view is MarkdownView => view instanceof MarkdownView);
}
