import type { PluginSettings } from "./pluginSettings";

export interface SettingsStore {
  readonly current: () => PluginSettings;
  readonly update: (changes: Partial<PluginSettings>) => Promise<void>;
}

export function savedSettingsStore(
  initial: PluginSettings,
  save: (settings: PluginSettings) => Promise<void>,
): SettingsStore {
  let settings = initial;
  let lastSave: Promise<void> = Promise.resolve();
  return {
    current: () => settings,
    update: (changes) => {
      const saving = lastSave.then(async () => {
        const updated = { ...settings, ...changes };
        await save(updated);
        settings = updated;
      });
      lastSave = saving.catch(() => undefined);
      return saving;
    },
  };
}
