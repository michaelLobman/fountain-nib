import type { App, TFile } from "obsidian";
import { isScriptNote } from "../fountain/scriptNote";

export function isScriptFile(app: App, file: TFile | null): boolean {
  if (!file) return false;
  return isScriptNote({
    path: file.path,
    frontmatter: app.metadataCache.getFileCache(file)?.frontmatter,
  });
}
