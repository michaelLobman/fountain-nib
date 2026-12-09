import { MarkdownView } from "obsidian";
import type { App } from "obsidian";

export function openMarkdownViews(app: App): MarkdownView[] {
  return app.workspace
    .getLeavesOfType("markdown")
    .map((leaf) => leaf.view)
    .filter((view): view is MarkdownView => view instanceof MarkdownView);
}
