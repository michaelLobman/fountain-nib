import type {
  MarkdownView,
  MarkdownViewModeType,
  Plugin,
  TAbstractFile,
  TFile,
} from "obsidian";
import { openMarkdownViews } from "./markdownViews";
import { isScriptFile } from "./scriptFiles";
import type { ColorScheme } from "../settings/pluginSettings";
import { onScriptStatusMayChange } from "./scriptStatus";

const SCRIPT_VIEW_CLASS = "fn-script-view";
const MONOCHROME_CLASS = "fn-monochrome";

interface ViewStatus {
  readonly file: TFile | null;
  readonly isScript: boolean;
  readonly mode: MarkdownViewModeType;
}

export interface ScriptViewOptions {
  readonly colorScheme: () => ColorScheme;
  readonly onScriptView: (doc: Document) => void;
}

export function registerScriptViewClass(
  plugin: Plugin,
  { colorScheme, onScriptView }: ScriptViewOptions,
): () => void {
  const { app } = plugin;
  const lastStatus = new WeakMap<MarkdownView, ViewStatus>();

  const markScriptViews = (changed: TAbstractFile | null = null): void => {
    for (const view of openMarkdownViews(app)) {
      if (changed && view.file !== changed) continue;
      const status = {
        file: view.file,
        isScript: isScriptFile(app, view.file),
        mode: view.getMode(),
      };
      const previous = lastStatus.get(view);
      lastStatus.set(view, status);
      if (status.isScript) onScriptView(view.containerEl.doc);
      view.containerEl.classList.toggle(SCRIPT_VIEW_CLASS, status.isScript);
      view.containerEl.classList.toggle(
        MONOCHROME_CLASS,
        status.isScript && colorScheme() === "monochrome",
      );
      if (previous && needsRerender(previous, status)) {
        view.previewMode.rerender(true);
      }
    }
  };

  const markAllScriptViews = (): void => {
    markScriptViews();
  };

  app.workspace.onLayoutReady(markAllScriptViews);
  plugin.registerEvent(app.workspace.on("layout-change", markAllScriptViews));
  onScriptStatusMayChange(plugin, markScriptViews);
  plugin.register(() => {
    for (const view of openMarkdownViews(app)) {
      view.containerEl.classList.remove(SCRIPT_VIEW_CLASS, MONOCHROME_CLASS);
    }
  });
  return markAllScriptViews;
}

function needsRerender(previous: ViewStatus, current: ViewStatus): boolean {
  if (previous.file !== current.file) return false;
  return (
    previous.isScript !== current.isScript ||
    (current.isScript && enteredReadingView(previous, current))
  );
}

function enteredReadingView(
  previous: ViewStatus,
  current: ViewStatus,
): boolean {
  return previous.mode !== "preview" && current.mode === "preview";
}
