import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "../../src/settings/pluginSettings";
import type { PluginSettings } from "../../src/settings/pluginSettings";
import { savedSettingsStore } from "../../src/settings/settingsStore";

describe("savedSettingsStore", () => {
  it("applies a change once it is saved", async () => {
    const saved: PluginSettings[] = [];
    const store = savedSettingsStore(DEFAULT_SETTINGS, (settings) => {
      saved.push(settings);
      return Promise.resolve();
    });
    await store.update({ paperSize: "a4" });
    expect(store.current()).toEqual({ ...DEFAULT_SETTINGS, paperSize: "a4" });
    expect(saved).toEqual([store.current()]);
  });

  it("keeps the current settings when a save fails", async () => {
    const store = savedSettingsStore(DEFAULT_SETTINGS, () =>
      Promise.reject(new Error("disk full")),
    );
    await expect(store.update({ paperSize: "a4" })).rejects.toThrow(
      "disk full",
    );
    expect(store.current()).toEqual(DEFAULT_SETTINGS);
  });

  it("saves changes in order, each on top of the last", async () => {
    const saved: PluginSettings[] = [];
    let finishFirstSave = (): void => undefined;
    const store = savedSettingsStore(DEFAULT_SETTINGS, (settings) => {
      saved.push(settings);
      if (saved.length > 1) return Promise.resolve();
      return new Promise((resolve) => {
        finishFirstSave = resolve;
      });
    });
    const first = store.update({ paperSize: "a4" });
    const second = store.update({ colorScheme: "monochrome" });
    await Promise.resolve();
    finishFirstSave();
    await Promise.all([first, second]);
    expect(saved).toEqual([
      { ...DEFAULT_SETTINGS, paperSize: "a4" },
      { paperSize: "a4", colorScheme: "monochrome" },
    ]);
  });

  it("still saves the next change after one fails", async () => {
    let saves = 0;
    const store = savedSettingsStore(DEFAULT_SETTINGS, () =>
      ++saves === 1
        ? Promise.reject(new Error("disk full"))
        : Promise.resolve(),
    );
    await expect(store.update({ paperSize: "a4" })).rejects.toThrow(
      "disk full",
    );
    await store.update({ colorScheme: "monochrome" });
    expect(store.current()).toEqual({
      ...DEFAULT_SETTINGS,
      colorScheme: "monochrome",
    });
  });
});
