import type { MarkdownView, Plugin, TFile } from "obsidian";
import { openMarkdownViews } from "./markdownViews";
import { isScriptFile } from "./scriptFiles";
import { onScriptStatusMayChange } from "./scriptStatus";

const SCRIPT_VIEW_CLASS = "fn-script-view";

interface ViewStatus {
  readonly file: TFile | null;
  readonly isScript: boolean;
}

export function registerScriptViewClass(plugin: Plugin): void {
  const { app } = plugin;
  const lastStatus = new WeakMap<MarkdownView, ViewStatus>();

  const markScriptViews = (): void => {
    for (const view of openMarkdownViews(app)) {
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
  onScriptStatusMayChange(plugin, () => {
    markScriptViews();
  });
  plugin.register(() => {
    for (const view of openMarkdownViews(app)) {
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
