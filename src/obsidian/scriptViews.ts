import { MarkdownView } from "obsidian";
import type { Plugin, TFile } from "obsidian";
import { isScriptFile } from "./scriptFiles";

const SCRIPT_VIEW_CLASS = "fn-script-view";

interface ViewStatus {
  readonly file: TFile | null;
  readonly isScript: boolean;
}

export function registerScriptViewClass(plugin: Plugin): void {
  const { app } = plugin;
  const lastStatus = new WeakMap<MarkdownView, ViewStatus>();

  const markScriptViews = (): void => {
    for (const view of markdownViews(plugin)) {
      const status = {
        file: view.file,
        isScript: isScriptFile(app, view.file),
      };
      const previous = lastStatus.get(view);
      lastStatus.set(view, status);
      view.containerEl.classList.toggle(SCRIPT_VIEW_CLASS, status.isScript);
      if (previous && changedScriptStatus(previous, status)) {
        view.previewMode.rerender(true);
      }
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

function changedScriptStatus(
  previous: ViewStatus,
  current: ViewStatus,
): boolean {
  return (
    previous.file === current.file && previous.isScript !== current.isScript
  );
}

function markdownViews(plugin: Plugin): MarkdownView[] {
  return plugin.app.workspace
    .getLeavesOfType("markdown")
    .map((leaf) => leaf.view)
    .filter((view): view is MarkdownView => view instanceof MarkdownView);
}
