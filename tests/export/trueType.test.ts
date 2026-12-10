import { describe, expect, it } from "vitest";
import { TrueTypeError, parseTrueType } from "../../src/export/trueType";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";

const FACES = [
  {
    key: "regular",
    name: "CourierPrime-Regular",
    weight: 400,
    italicAngle: 0,
    glyphs: 415,
    xMin: -759,
    zeroWidth: [399, 400],
  },
  {
    key: "bold",
    name: "CourierPrime-Bold",
    weight: 700,
    italicAngle: 0,
    glyphs: 415,
    xMin: -793,
    zeroWidth: [399, 400],
  },
  {
    key: "italic",
    name: "CourierPrime-Italic",
    weight: 400,
    italicAngle: -10,
    glyphs: 416,
    xMin: -922,
    zeroWidth: [400, 401],
  },
  {
    key: "boldItalic",
    name: "CourierPrime-BoldItalic",
    weight: 700,
    italicAngle: -10,
    glyphs: 416,
    xMin: -941,
    zeroWidth: [400, 401],
  },
] as const;

describe("parseTrueType", () => {
  for (const face of FACES) {
    describe(face.name, () => {
      const font = parseTrueType(COURIER_PRIME[face.key]);

      it("reads the names and metrics a PDF needs", () => {
        expect(font).toMatchObject({
          postScriptName: face.name,
          unitsPerEm: 2048,
          ascender: 1600,
          descender: -700,
          capHeight: 1187,
          weightClass: face.weight,
          italicAngle: face.italicAngle,
          isFixedPitch: true,
          glyphCount: face.glyphs,
        });
        expect(font.boundingBox.xMin).toBe(face.xMin);
        expect(font.boundingBox.yMax).toBe(1827);
      });

      it("maps code points to glyphs", () => {
        expect(font.glyphId(0x20)).toBe(3);
        expect(font.glyphId("A".codePointAt(0) ?? 0)).toBe(36);
        expect(font.glyphId("é".codePointAt(0) ?? 0)).toBe(167);
      });

      it("gives glyph 0 for a character the font lacks", () => {
        expect(font.glyphId("→".codePointAt(0) ?? 0)).toBe(0);
        expect(font.glyphId("М".codePointAt(0) ?? 0)).toBe(0);
        expect(font.glyphId("🎬".codePointAt(0) ?? 0)).toBe(0);
      });

      it("has one advance for every glyph but the zero-width marks", () => {
        const widths = Array.from({ length: font.glyphCount }, (_, glyph) =>
          font.advanceWidth(glyph),
        );
        const zeroWidth = widths.flatMap((width, glyph) =>
          width === 0 ? [glyph] : [],
        );
        expect(zeroWidth).toEqual(face.zeroWidth);
        expect(new Set(widths)).toEqual(new Set([0, 1228]));
      });
    });
  }

  it("rejects a truncated file", () => {
    const truncated = COURIER_PRIME.regular.slice(0, 200);
    expect(() => parseTrueType(truncated)).toThrow(TrueTypeError);
    expect(() => parseTrueType(truncated)).toThrow(/truncated or malformed/);
  });

  it("rejects a file that isn't a TrueType font", () => {
    const text = new TextEncoder().encode("OTTO, but not really a font");
    expect(() => parseTrueType(text)).toThrow(/Only TrueType fonts/);
  });

  it("rejects an empty file", () => {
    expect(() => parseTrueType(new Uint8Array())).toThrow(TrueTypeError);
  });
});
