import { afterEach, describe, expect, it, vi } from "vitest";
import { textWidth, writePdf } from "../../src/export/pdfWriter";
import type { PdfInfo, PdfPage, PdfText } from "../../src/export/pdfWriter";
import { parseTrueType } from "../../src/export/trueType";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";
import {
  binaryString,
  infoString,
  object,
  objectsOfType,
  pageAt,
  pageContent,
  pageObjects,
  pageText,
  pageTexts,
  readPdf,
  reference,
} from "../support/pdfReader";

const regular = parseTrueType(COURIER_PRIME.regular);
const italic = parseTrueType(COURIER_PRIME.italic);

const INFO: PdfInfo = {
  title: "The Drawer",
  author: "Mara Quill",
  creator: "Fountain Nib",
  producer: "Fountain Nib",
  created: new Date("2026-12-09T12:34:56Z"),
};

function text(content: string, y: number, font = regular): PdfText {
  return { font, size: 12, x: 108, y, text: content };
}

function page(texts: readonly PdfText[]): PdfPage {
  return { width: 612, height: 792, texts, lines: [] };
}

async function write(
  pages: readonly PdfPage[],
  info: Partial<PdfInfo> = {},
): ReturnType<typeof readPdf> {
  const { bytes } = await writePdf(pages, { ...INFO, ...info });
  return readPdf(bytes);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("writePdf", () => {
  it("starts with a header and a binary comment line", async () => {
    const { bytes } = await writePdf([page([text("Hello", 700)])], INFO);
    expect(binaryString(bytes.slice(0, 9))).toBe("%PDF-1.7\n");
    expect(bytes[9]).toBe(0x25);
    expect([...bytes.slice(10, 14)].every((byte) => byte > 127)).toBe(true);
    expect(bytes[14]).toBe(0x0a);
  });

  it("writes the same file for the same pages, apart from its ID", async () => {
    const pages = [
      page([text("One", 700), text("Slanted", 688, italic)]),
      page([text("Two", 700)]),
    ];
    const withoutId = async (): Promise<string> => {
      const { bytes } = await writePdf(pages, INFO);
      return binaryString(bytes).replace(/\/ID \[[^\]]*\]/, "");
    };
    expect(await withoutId()).toBe(await withoutId());
  });

  it("points every cross-reference entry at the start of its object", async () => {
    const pdf = await write([
      page([text("One", 700)]),
      page([text("Two", 700, italic)]),
    ]);
    const size = Number(/\/Size (\d+)/.exec(pdf.trailer)?.[1]);
    expect(pdf.objects.size).toBe(size - 1);
    for (const [number, found] of pdf.objects) {
      expect(
        pdf.text.startsWith(`${String(number)} 0 obj\n`, found.offset),
      ).toBe(true);
    }
    expect(pdf.trailer).toMatch(/\/ID \[<[0-9A-F]{32}> <[0-9A-F]{32}>\]/);
  });

  it("writes one US Letter page per page, in order", async () => {
    const pdf = await write([
      page([text("First", 700)]),
      page([text("Second", 700)]),
      page([text("Third", 700)]),
    ]);
    const pages = pageObjects(pdf);
    expect(pages.map((p) => pageText(pdf, p))).toEqual([
      "First",
      "Second",
      "Third",
    ]);
    for (const p of pages)
      expect(p.dictionary).toContain("/MediaBox [0 0 612 792]");
  });

  it("writes plain titles as escaped literal strings", async () => {
    const title = String.raw`Back\slash (and) parens`;
    const pdf = await write([page([])], { title, author: null });
    expect(pdf.text).toContain(String.raw`/Title (Back\\slash \(and\) parens)`);
    expect(infoString(pdf, "Title")).toBe(title);
    expect(infoString(pdf, "Author")).toBeNull();
    expect(infoString(pdf, "Creator")).toBe("Fountain Nib");
    expect(infoString(pdf, "CreationDate")).toBe("D:20261209123456Z");
  });

  it("writes other titles as UTF-16 with a byte-order mark", async () => {
    const title = "Тайна — Café 🎬";
    const pdf = await write([page([])], { title, author: "Zoë Ångström" });
    expect(pdf.text).toMatch(/\/Title <FEFF[0-9A-F]+>/);
    expect(infoString(pdf, "Title")).toBe(title);
    expect(infoString(pdf, "Author")).toBe("Zoë Ångström");
  });

  it("compresses every stream, and each inflates to its content", async () => {
    const pdf = await write([page([text("Hello", 700)])]);
    const streams = [...pdf.objects.values()].filter((o) => o.stream);
    expect(streams.length).toBeGreaterThan(0);
    for (const stream of streams) {
      expect(stream.dictionary).toContain("/Filter /FlateDecode");
    }
    const [fontFile] = fontFiles(pdf);
    expect(fontFile?.stream).toEqual(COURIER_PRIME.regular);
    expect(fontFile?.dictionary).toContain(
      `/Length1 ${String(COURIER_PRIME.regular.length)}`,
    );
  });

  it("writes streams uncompressed where compression isn't available", async () => {
    vi.stubGlobal("CompressionStream", undefined);
    const pdf = await write([page([text("Hello", 700)])]);
    expect(pdf.text).not.toContain("/FlateDecode");
    expect(fontFiles(pdf)[0]?.rawStream).toEqual(COURIER_PRIME.regular);
    expect(pageText(pdf, pageAt(pdf, 0))).toBe("Hello");
  });

  it("embeds only the faces that are used, once each", async () => {
    const pdf = await write([
      page([text("Plain", 700), text("Slanted", 688, italic)]),
      page([text("Plain again", 700)]),
    ]);
    const fonts = objectsOfType(pdf, "Font").filter((f) =>
      f.dictionary.includes("/Subtype /Type0"),
    );
    expect(
      fonts.map((f) => /\/BaseFont \/(\S+)/.exec(f.dictionary)?.[1]),
    ).toEqual(["CourierPrime-Regular", "CourierPrime-Italic"]);
    expect(fontFiles(pdf)).toHaveLength(2);
  });

  it("writes no fonts for pages without text", async () => {
    const pdf = await write([page([])]);
    expect(objectsOfType(pdf, "Font")).toHaveLength(0);
    expect(pageObjects(pdf)).toHaveLength(1);
  });

  it("describes the font for viewers", async () => {
    const pdf = await write([page([text("A", 700, italic)])]);
    const [descriptor] = objectsOfType(pdf, "FontDescriptor");
    expect(descriptor?.dictionary).toContain("/Flags 97");
    expect(descriptor?.dictionary).toContain("/ItalicAngle -10");
    expect(descriptor?.dictionary).toContain("/Ascent 781 /Descent -342");
    expect(descriptor?.dictionary).toContain("/CapHeight 580");
    const [cidFont] = objectsOfType(pdf, "Font").filter((f) =>
      f.dictionary.includes("/CIDFontType2"),
    );
    expect(cidFont?.dictionary).toContain("/DW 599.609 /W [400 [0] 401 [0]]");
    expect(cidFont?.dictionary).toContain("/CIDToGIDMap /Identity");
  });

  it("maps glyphs back to text, and draws glyph 0 for a missing character", async () => {
    const pdf = await write([page([text("Café → Paris", 700)])]);
    const [placed] = pageTexts(pdf, pageAt(pdf, 0));
    expect(placed?.glyphs[5]).toBe(0);
    expect(placed?.text).toBe("Café � Paris");
    expect(placed).toMatchObject({ x: 108, y: 700 });
  });

  it("reports each missing character once, in the order drawn", async () => {
    const { missingCharacters } = await writePdf(
      [
        page([text("A → B", 700), text("🎬 → М", 688, italic)]),
        page([text("М again", 700)]),
      ],
      INFO,
    );
    expect(missingCharacters).toEqual(["→", "🎬", "М"]);
  });

  it("draws lines with their thickness", async () => {
    const pdf = await write([
      {
        width: 612,
        height: 792,
        texts: [],
        lines: [
          {
            from: { x: 108, y: 698.2 },
            to: { x: 144, y: 698.2 },
            thickness: 0.6,
          },
        ],
      },
    ]);
    expect(pageContent(pdf, pageAt(pdf, 0))).toContain(
      "0.6 w 108 698.2 m 144 698.2 l S",
    );
  });

  it("refuses a position that isn't a number", async () => {
    await expect(writePdf([page([text("Lost", NaN)])], INFO)).rejects.toThrow(
      RangeError,
    );
  });
});

describe("textWidth", () => {
  it("measures advances at the font size", () => {
    expect(textWidth(regular, "Hello", 12)).toBe((5 * 1228 * 12) / 2048);
    expect(textWidth(regular, "", 12)).toBe(0);
  });
});

function fontFiles(pdf: Awaited<ReturnType<typeof readPdf>>) {
  return objectsOfType(pdf, "FontDescriptor").map((descriptor) =>
    object(pdf, reference(descriptor.dictionary, "FontFile2")),
  );
}
