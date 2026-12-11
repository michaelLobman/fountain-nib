import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  isColorScheme,
  parseSettings,
} from "../../src/settings/pluginSettings";

describe("parseSettings", () => {
  it("uses the defaults when nothing is saved", () => {
    expect(parseSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
  });

  it("defaults to Sky", () => {
    expect(DEFAULT_SETTINGS.colorScheme).toBe("sky");
  });

  it("keeps a saved color scheme", () => {
    expect(parseSettings({ colorScheme: "monochrome" })).toEqual({
      ...DEFAULT_SETTINGS,
      colorScheme: "monochrome",
    });
  });

  it("defaults to US Letter and keeps a saved paper size", () => {
    expect(DEFAULT_SETTINGS.paperSize).toBe("letter");
    expect(parseSettings({ paperSize: "a4" })).toEqual({
      ...DEFAULT_SETTINGS,
      paperSize: "a4",
    });
  });

  it("falls back to the default for an unknown paper size", () => {
    expect(parseSettings({ paperSize: "legal" })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ paperSize: "A4" })).toEqual(DEFAULT_SETTINGS);
  });

  it("falls back to the default for an unknown or malformed scheme", () => {
    expect(parseSettings({ colorScheme: "meadow" })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings({ colorScheme: 3 })).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("monochrome")).toEqual(DEFAULT_SETTINGS);
  });

  it("drops keys it doesn't know", () => {
    expect(parseSettings({ colorScheme: "sky", extra: true })).toEqual(
      DEFAULT_SETTINGS,
    );
  });
});

describe("isColorScheme", () => {
  it("accepts only the built-in schemes", () => {
    expect(isColorScheme("sky")).toBe(true);
    expect(isColorScheme("monochrome")).toBe(true);
    expect(isColorScheme("Sky")).toBe(false);
  });
});
