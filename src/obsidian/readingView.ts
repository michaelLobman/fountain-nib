import type { App, MarkdownPostProcessorContext, Plugin } from "obsidian";
import { classifyLines } from "../fountain/classify";
import type { ClassifiedLine } from "../fountain/classify";
import {
  sectionScriptLines,
  styleScriptSection,
} from "../reading/scriptSection";
import { isScriptFile } from "./scriptFiles";

export function registerReadingView(plugin: Plugin): void {
  const classify = classifyLastDocument();
  plugin.registerMarkdownPostProcessor((section, context) => {
    if (!isScriptPath(plugin.app, context)) return;
    const info = context.getSectionInfo(section);
    if (!info) return;
    styleScriptSection(section, sectionScriptLines(classify(info.text), info));
  });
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
