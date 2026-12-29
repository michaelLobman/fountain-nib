/// <reference types="node" />
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const styles = readFileSync(
  new URL("../../styles.css", import.meta.url),
  "utf8",
);

function fnColorsSetBy(selector: string): Map<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const block = new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`).exec(styles);
  if (!block?.[1]) throw new Error(`No "${selector}" rule in styles.css`);
  const colors = new Map<string, string>();
  for (const [, name, value] of block[1].matchAll(
    /--fn-([a-z-]+):\s*(#[0-9a-f]{6})\b/gi,
  )) {
    if (name && value) colors.set(name, value);
  }
  return colors;
}

function channels(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255].map(
    (channel) => channel / 255,
  ) as [number, number, number];
}

function wcagRelativeLuminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  ) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function wcagContrastRatio(a: string, b: string): number {
  const [light, dark] = [
    wcagRelativeLuminance(a),
    wcagRelativeLuminance(b),
  ].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

function apcaLightnessContrast(text: string, background: string): number {
  const screenLuminance = (hex: string) => {
    const [r, g, b] = channels(hex).map((c) => c ** 2.4) as [
      number,
      number,
      number,
    ];
    const y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b;
    return y > 0.022 ? y : y + (0.022 - y) ** 1.414;
  };
  const t = screenLuminance(text);
  const b = screenLuminance(background);
  const contrast =
    b > t ? (b ** 0.56 - t ** 0.57) * 1.14 : (b ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(contrast) < 0.1 ? 0 : (Math.abs(contrast) - 0.027) * 100;
}

const READING_TEXT = [
  "scene-heading-color",
  "transition-color",
  "parenthetical-color",
  "title-page-color",
];
const FAINT_TEXT = ["page-break-color", "unprinted-color"];

describe.each([
  ["light", "body"],
  ["dark", "body.theme-dark"],
])("the %s palette", (_mode, selector) => {
  const palette = fnColorsSetBy(selector);
  const color = (name: string) => {
    const value = palette.get(name);
    if (!value) throw new Error(`${selector} sets no --fn-${name}`);
    return value;
  };
  const background = color("background");

  it("gives body text WCAG AAA and APCA body-text contrast", () => {
    expect(wcagContrastRatio(color("text-color"), background)).toBeGreaterThan(
      7,
    );
    expect(
      apcaLightnessContrast(color("text-color"), background),
    ).toBeGreaterThan(75);
  });

  it.each(READING_TEXT)("keeps %s readable", (name) => {
    expect(wcagContrastRatio(color(name), background)).toBeGreaterThan(4.5);
    expect(apcaLightnessContrast(color(name), background)).toBeGreaterThan(60);
  });

  it.each(FAINT_TEXT)("keeps %s at WCAG AA", (name) => {
    expect(wcagContrastRatio(color(name), background)).toBeGreaterThan(4.5);
  });

  it("makes the one-pixel caret easy to find", () => {
    expect(wcagContrastRatio(color("caret-color"), background)).toBeGreaterThan(
      4.5,
    );
  });

  it("keeps selected text at WCAG AAA and the selection visible", () => {
    const selection = color("selection-color");
    expect(wcagContrastRatio(color("text-color"), selection)).toBeGreaterThan(
      7,
    );
    expect(wcagContrastRatio(selection, background)).toBeGreaterThan(1.3);
  });
});

const CARD_COLORS = ["sky", "orange", "green", "yellow", "purple"];

describe.each([
  ["light", "body"],
  ["dark", "body.theme-dark"],
])("the %s beat board", (_mode, selector) => {
  const palette = new Map([
    ...fnColorsSetBy("body"),
    ...fnColorsSetBy(selector),
  ]);
  const color = (name: string) => {
    const value = palette.get(name);
    if (!value) throw new Error(`${selector} sets no --fn-${name}`);
    return value;
  };
  const tint = (name: string) => color(`card-${name}-tint`);

  it.each(CARD_COLORS)("keeps %s titles at WCAG AA on their card", (name) => {
    expect(
      wcagContrastRatio(color(`card-${name}`), tint(name)),
    ).toBeGreaterThan(4.5);
  });

  it.each(CARD_COLORS)(
    "keeps description text at WCAG AAA on a %s card",
    (name) => {
      expect(
        wcagContrastRatio(color("card-text-color"), tint(name)),
      ).toBeGreaterThan(7);
    },
  );

  it.each(CARD_COLORS)("keeps muted text at WCAG AA on a %s card", (name) => {
    expect(
      wcagContrastRatio(color("card-placeholder-color"), tint(name)),
    ).toBeGreaterThan(4.5);
  });

  it.each(CARD_COLORS)("keeps the trash can visible on a %s card", (name) => {
    expect(
      wcagContrastRatio(color("card-delete-color"), tint(name)),
    ).toBeGreaterThan(3);
  });

  it.each(["card-text-color", "card-placeholder-color"])(
    "keeps column headers in %s at WCAG AA on their badge",
    (name) => {
      expect(
        wcagContrastRatio(color(name), color("card-background")),
      ).toBeGreaterThan(4.5);
    },
  );

  it("draws every color's dot in its dark-mode shade", () => {
    const dark = fnColorsSetBy("body.theme-dark");
    for (const name of CARD_COLORS) {
      expect(palette.get(`card-${name}-mark`)).toBe(dark.get(`card-${name}`));
    }
  });
});

describe("the monochrome scheme", () => {
  const rule = /:where\(\.fn-script-view\.fn-monochrome\) \{([^}]*)\}/.exec(
    styles,
  )?.[1];

  it.each(["scene-heading-color", "transition-color"])(
    "shows %s in the text color",
    (name) => {
      expect(rule).toContain(`--fn-${name}: var(--fn-text-color);`);
    },
  );

  it("leaves the caret and selection orange", () => {
    expect(rule).not.toMatch(/--fn-(caret|selection)-color/);
  });
});
