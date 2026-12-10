export const COLOR_SCHEMES = ["sky", "monochrome"] as const;

export type ColorScheme = (typeof COLOR_SCHEMES)[number];

export interface PluginSettings {
  readonly colorScheme: ColorScheme;
}

export const DEFAULT_SETTINGS: PluginSettings = { colorScheme: "sky" };

export function parseSettings(data: unknown): PluginSettings {
  if (typeof data !== "object" || data === null) return DEFAULT_SETTINGS;
  const { colorScheme } = data as Record<string, unknown>;
  return {
    colorScheme: isColorScheme(colorScheme)
      ? colorScheme
      : DEFAULT_SETTINGS.colorScheme,
  };
}

export function isColorScheme(value: unknown): value is ColorScheme {
  return COLOR_SCHEMES.some((scheme) => scheme === value);
}
