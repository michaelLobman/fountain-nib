import type { App, MarkdownPostProcessorContext, Plugin } from "obsidian";
import { classifyLines } from "../fountain/classify";
import type { ClassifiedLine } from "../fountain/classify";
import {
  blankLinesAbove,
  sectionScriptLines,
  spaceScriptSection,
  styleScriptSection,
} from "../reading/scriptSection";
import { openMarkdownViews } from "./markdownViews";
import { isScriptFile } from "./scriptFiles";

export function registerReadingView(plugin: Plugin): void {
  const { app } = plugin;
  const classify = classifyLastDocument();
  let isLoaded = true;
  plugin.registerMarkdownPostProcessor((section, context) => {
    if (!isLoaded || !isScriptPath(app, context)) return;
    const info = context.getSectionInfo(section);
    if (!info) return;
    const lines = classify(info.text);
    const scriptLines = sectionScriptLines(lines, info);
    if (scriptLines.length === 0) return;
    styleScriptSection(section, scriptLines);
    spaceScriptSection(section, blankLinesAbove(lines, info));
  });
  app.workspace.onLayoutReady(() => {
    rerenderScriptViews(app);
  });
  plugin.register(() => {
    isLoaded = false;
    rerenderScriptViews(app);
  });
}

function rerenderScriptViews(app: App): void {
  for (const view of openMarkdownViews(app)) {
    if (isScriptFile(app, view.file)) view.previewMode.rerender(true);
  }
}

function isScriptPath(
  app: App,
  { sourcePath }: MarkdownPostProcessorContext,
): boolean {
  return isScriptFile(app, app.vault.getFileByPath(sourcePath));
}

function classifyLastDocument(): (text: string) => readonly ClassifiedLine[] {
  let lastText: string | null = null;
  let lastLines: readonly ClassifiedLine[] = [];
  return (text) => {
    if (text !== lastText) {
      lastText = text;
      lastLines = classifyLines(text.split("\n"));
    }
    return lastLines;
  };
}
