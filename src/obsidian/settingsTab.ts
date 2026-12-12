import { Notice, PluginSettingTab } from "obsidian";
import type { App, Plugin, SettingDefinitionItem } from "obsidian";
import { isPaperSize } from "../export/paper";
import type { PaperSize } from "../export/paper";
import { DEFAULT_SETTINGS, isColorScheme } from "../settings/pluginSettings";
import type { ColorScheme, PluginSettings } from "../settings/pluginSettings";
import type { SettingsStore } from "../settings/settingsStore";
import { NOTICE_DURATION_MS } from "./notices";

const COLOR_SCHEME_NAMES: Record<ColorScheme, string> = {
  sky: "Sky",
  monochrome: "Monochrome",
};

const PAPER_SIZE_NAMES: Record<PaperSize, string> = {
  letter: "US Letter",
  a4: "A4",
};

export class FountainNibSettingTab extends PluginSettingTab {
  constructor(
    app: App,
    plugin: Plugin,
    private readonly store: SettingsStore,
  ) {
    super(app, plugin);
  }

  override getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: "Script colors",
        desc: "Sky shows scene headings and transitions in blue. Monochrome keeps them in the text color. The caret and selection stay orange in both.",
        control: {
          type: "dropdown",
          key: "colorScheme",
          options: COLOR_SCHEME_NAMES,
        },
      },
      {
        name: "Paper size",
        desc: "The page size of exported PDFs. A4 pages hold 58 lines of script instead of 54; every line breaks at the same word on both.",
        control: {
          type: "dropdown",
          key: "paperSize",
          options: PAPER_SIZE_NAMES,
        },
      },
    ];
  }

  override getControlValue(key: string): unknown {
    const settings = this.store.current();
    return isSettingKey(key) ? settings[key] : undefined;
  }

  override async setControlValue(key: string, value: unknown): Promise<void> {
    const changes = parseChange(key, value);
    if (!changes) return;
    try {
      await this.store.update(changes);
    } catch (error) {
      console.error("Fountain Nib: couldn't save settings", error);
      new Notice(
        "Couldn't save Fountain Nib settings.",
        NOTICE_DURATION_MS.error,
      );
      this.update();
    }
  }
}

function isSettingKey(key: string): key is keyof PluginSettings {
  return Object.hasOwn(DEFAULT_SETTINGS, key);
}

function parseChange(
  key: string,
  value: unknown,
): Partial<PluginSettings> | undefined {
  if (key === "colorScheme" && isColorScheme(value)) {
    return { colorScheme: value };
  }
  if (key === "paperSize" && isPaperSize(value)) return { paperSize: value };
  return undefined;
}
