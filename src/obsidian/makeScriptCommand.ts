import { Notice } from "obsidian";
import type { App, Plugin, TFile } from "obsidian";
import { isMarkdownPath, scriptPropertyKey } from "../fountain/scriptNote";
import { NOTICE_DURATION_MS } from "./notices";
import { isScriptFile } from "./scriptFiles";

export function registerMakeScriptCommand(plugin: Plugin): void {
  const { app } = plugin;
  plugin.addCommand({
    id: "make-script",
    name: "Make this note a script",
    checkCallback: (checking) => {
      const file = app.workspace.getActiveFile();
      if (!file || !isMarkdownPath(file.path)) return false;
      if (isScriptFile(app, file)) return false;
      if (!checking) void makeScript(app, file);
      return true;
    },
  });
}

async function makeScript(app: App, file: TFile): Promise<void> {
  try {
    await app.fileManager.processFrontMatter(
      file,
      (frontmatter: Record<string, unknown>) => {
        frontmatter[scriptPropertyKey(frontmatter)] = true;
      },
    );
  } catch (error) {
    console.error("Fountain Nib: couldn't make the note a script", error);
    new Notice(
      `Couldn't make “${file.basename}” a script. Check its properties for errors.`,
      NOTICE_DURATION_MS.error,
    );
  }
}
