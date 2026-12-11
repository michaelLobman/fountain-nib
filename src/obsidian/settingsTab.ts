import { Notice, PluginSettingTab, Setting } from "obsidian";
import type { App, Plugin } from "obsidian";
import { isPaperSize } from "../export/paper";
import type { PaperSize } from "../export/paper";
import { isColorScheme } from "../settings/pluginSettings";
import type { ColorScheme, PluginSettings } from "../settings/pluginSettings";

const COLOR_SCHEME_NAMES: Record<ColorScheme, string> = {
  sky: "Sky",
  monochrome: "Monochrome",
};

const PAPER_SIZE_NAMES: Record<PaperSize, string> = {
  letter: "US Letter",
  a4: "A4",
};

export interface SettingsStore {
  readonly current: () => PluginSettings;
  readonly update: (changes: Partial<PluginSettings>) => Promise<void>;
}

interface Choice<K extends keyof PluginSettings> {
  readonly key: K;
  readonly name: string;
  readonly description: string;
  readonly options: Record<PluginSettings[K], string>;
  readonly isOption: (value: unknown) => value is PluginSettings[K];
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
    this.addChoice({
      key: "colorScheme",
      name: "Script colors",
      description:
        "Sky shows scene headings and transitions in blue. Monochrome keeps them in the text color. The caret and selection stay orange in both.",
      options: COLOR_SCHEME_NAMES,
      isOption: isColorScheme,
    });
    this.addChoice({
      key: "paperSize",
      name: "Paper size",
      description:
        "The page size of exported PDFs. A4 pages hold 58 lines of script instead of 54; every line breaks at the same word on both.",
      options: PAPER_SIZE_NAMES,
      isOption: isPaperSize,
    });
  }

  private addChoice<K extends keyof PluginSettings>({
    key,
    name,
    description,
    options,
    isOption,
  }: Choice<K>): void {
    new Setting(this.containerEl)
      .setName(name)
      .setDesc(description)
      .addDropdown((dropdown) =>
        dropdown
          .addOptions(options)
          .setValue(this.store.current()[key])
          .onChange(async (value) => {
            if (!isOption(value)) return;
            try {
              await this.store.update({ [key]: value });
            } catch (error) {
              console.error("Fountain Nib: couldn't save settings", error);
              new Notice("Couldn't save Fountain Nib settings.");
              dropdown.setValue(this.store.current()[key]);
            }
          }),
      );
  }
}
