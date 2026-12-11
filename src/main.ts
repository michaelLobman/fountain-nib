import { Plugin } from "obsidian";
import { registerCapitalizeCommand } from "./obsidian/capitalizeCommand";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerMakeScriptCommand } from "./obsidian/makeScriptCommand";
import { registerPdfExport } from "./obsidian/pdfExport";
import { registerReadingView } from "./obsidian/readingView";
import { registerScriptViewClass } from "./obsidian/scriptViews";
import { FountainNibSettingTab } from "./obsidian/settingsTab";
import { DEFAULT_SETTINGS, parseSettings } from "./settings/pluginSettings";
import type { PluginSettings } from "./settings/pluginSettings";

export default class FountainNibPlugin extends Plugin {
  override settings: PluginSettings = DEFAULT_SETTINGS;
  private lastSave: Promise<void> = Promise.resolve();

  override async onload(): Promise<void> {
    this.settings = parseSettings(await this.loadData());
    const loadFontIn = registerEditorFont(this);
    registerFountainEditor(this, loadFontIn);
    const refreshScriptViews = registerScriptViewClass(this, {
      colorScheme: () => this.settings.colorScheme,
      onScriptView: loadFontIn,
    });
    registerReadingView(this);
    registerPdfExport(this, () => this.settings.paperSize);
    registerCapitalizeCommand(this);
    registerMakeScriptCommand(this);
    this.addSettingTab(
      new FountainNibSettingTab(this.app, this, {
        current: () => this.settings,
        update: async (changes) => {
          await this.saveSettings(changes);
          refreshScriptViews();
        },
      }),
    );
  }

  private saveSettings(changes: Partial<PluginSettings>): Promise<void> {
    const save = this.lastSave.then(async () => {
      const settings = { ...this.settings, ...changes };
      await this.saveData(settings);
      this.settings = settings;
    });
    this.lastSave = save.catch(() => undefined);
    return save;
  }
}
