import { Notice, PluginSettingTab, Setting } from "obsidian";
import type { App, Plugin } from "obsidian";
import { isColorScheme } from "../settings/pluginSettings";
import type { ColorScheme, PluginSettings } from "../settings/pluginSettings";

const COLOR_SCHEME_NAMES: Record<ColorScheme, string> = {
  sky: "Sky",
  monochrome: "Monochrome",
};

export interface SettingsStore {
  readonly current: () => PluginSettings;
  readonly update: (changes: Partial<PluginSettings>) => Promise<void>;
}

export class FountainNibSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    plugin: Plugin,
    private readonly store: SettingsStore,
  ) {
    super(app, plugin);
  }

  override display(): void {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Script colors")
      .setDesc(
        "Sky shows scene headings and transitions in blue. Monochrome keeps them in the text color. The caret and selection stay orange in both.",
      )
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(COLOR_SCHEME_NAMES)
          .setValue(this.store.current().colorScheme)
          .onChange(async (value) => {
            if (!isColorScheme(value)) return;
            try {
              await this.store.update({ colorScheme: value });
            } catch (error) {
              console.error("Fountain Nib: couldn't save settings", error);
              new Notice("Couldn't save Fountain Nib settings.");
              dropdown.setValue(this.store.current().colorScheme);
            }
          }),
      );
  }
}
