import { isPaperSize } from "../export/paper";
import type { PaperSize } from "../export/paper";

export const COLOR_SCHEMES = ["sky", "monochrome"] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export interface PluginSettings {
  readonly colorScheme: ColorScheme;
  readonly paperSize: PaperSize;
}

export const DEFAULT_SETTINGS: PluginSettings = {
  colorScheme: "sky",
  paperSize: "letter",
};

export function parseSettings(data: unknown): PluginSettings {
  if (typeof data !== "object" || data === null) return DEFAULT_SETTINGS;
  const { colorScheme, paperSize } = data as Record<string, unknown>;
  return {
    colorScheme: isColorScheme(colorScheme)
      ? colorScheme
      : DEFAULT_SETTINGS.colorScheme,
    paperSize: isPaperSize(paperSize) ? paperSize : DEFAULT_SETTINGS.paperSize,
  };
}

export function isColorScheme(value: unknown): value is ColorScheme {
  return COLOR_SCHEMES.some((scheme) => scheme === value);
}
