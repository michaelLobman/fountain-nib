import { Plugin } from "obsidian";
import { registerBeatBoards } from "./obsidian/beatBoards";
import { registerCapitalizeCommand } from "./obsidian/capitalizeCommand";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerMakeScriptCommand } from "./obsidian/makeScriptCommand";
import { registerPdfExport } from "./obsidian/pdfExport";
import { registerReadingView } from "./obsidian/readingView";
import { registerScriptViewClass } from "./obsidian/scriptViews";
import { FountainNibSettingTab } from "./obsidian/settingsTab";
import { parseSettings } from "./settings/pluginSettings";
import { savedSettingsStore } from "./settings/settingsStore";

export default class FountainNibPlugin extends Plugin {
  private closeBeatBoards: (() => void) | null = null;

  override async onload(): Promise<void> {
    const settings = savedSettingsStore(
      parseSettings(await this.loadData()),
      (updated) => this.saveData(updated),
    );
    const loadFontIn = registerEditorFont(this);
    registerFountainEditor(this, loadFontIn);
    const refreshScriptViews = registerScriptViewClass(this, {
      colorScheme: () => settings.current().colorScheme,
      onScriptView: loadFontIn,
    });
    registerReadingView(this);
    registerPdfExport(this, () => settings.current().paperSize);
    registerCapitalizeCommand(this);
    registerMakeScriptCommand(this);
    this.closeBeatBoards = registerBeatBoards(this);
    this.addSettingTab(
      new FountainNibSettingTab(this.app, this, {
        current: settings.current,
        update: async (changes) => {
          await settings.update(changes);
          refreshScriptViews();
        },
      }),
    );
  }

  override onunload(): void {
    this.closeBeatBoards?.();
  }
}
