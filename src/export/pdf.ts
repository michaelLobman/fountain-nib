import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type { PDFFont, PDFPage } from "pdf-lib";
import { COLUMNS_PER_LINE } from "./page";
import type { Page, PageLine } from "./page";
import type { FontFiles } from "../fonts/courierPrime";
import { PLAIN } from "../fountain/inlineText";
import type { StyledRun, TextStyle } from "../fountain/inlineText";

export interface DocumentInfo {
  readonly title: string;
  readonly author: string | null;
}

export interface RenderedPdf {
  readonly bytes: Uint8Array;
  readonly missingCharacters: readonly string[];
}

type FontKey = keyof FontFiles;
type FontCache = ReadonlyMap<FontKey, PDFFont>;

const POINTS_PER_INCH = 72;
const PAGE_WIDTH = 8.5 * POINTS_PER_INCH;
const PAGE_HEIGHT = 11 * POINTS_PER_INCH;
const LEFT_MARGIN = 1.5 * POINTS_PER_INCH;
const TOP_MARGIN = 1 * POINTS_PER_INCH;
const FONT_SIZE = 12;
const LINE_HEIGHT = 12;
const BASELINE_OFFSET = 9;
const PAGE_NUMBER_BASELINE =
  PAGE_HEIGHT - 0.5 * POINTS_PER_INCH - BASELINE_OFFSET;
const CHARACTER_WIDTH = FONT_SIZE * 0.6;
const TEXT_RIGHT_EDGE = LEFT_MARGIN + COLUMNS_PER_LINE * CHARACTER_WIDTH;
const UNDERLINE_OFFSET = 1.8;
const UNDERLINE_THICKNESS = 0.6;
const INK = rgb(0, 0, 0);
const CREATOR = "Fountain Nib";

export async function renderPdf(
  pages: readonly Page[],
  fontFiles: FontFiles,
  info: DocumentInfo,
): Promise<RenderedPdf> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  setDocumentInfo(document, info);
  const fonts = await embedFonts(document, fontFiles, fontKeysUsed(pages));
  for (const page of pages)
    drawPage(document.addPage([PAGE_WIDTH, PAGE_HEIGHT]), page, fonts);
  return {
    bytes: await document.save(),
    missingCharacters: findMissingCharacters(pages, fonts),
  };
}

function setDocumentInfo(document: PDFDocument, info: DocumentInfo): void {
  document.setTitle(info.title);
  if (info.author) document.setAuthor(info.author);
  document.setCreator(CREATOR);
  document.setProducer(CREATOR);
}

function fontKeysUsed(pages: readonly Page[]): Set<FontKey> {
  const keys = new Set<FontKey>(["regular"]);
  for (const page of pages) {
    for (const line of page.lines) {
      for (const run of line.runs) keys.add(fontKey(run.style));
    }
  }
  return keys;
}

async function embedFonts(
  document: PDFDocument,
  files: FontFiles,
  keys: ReadonlySet<FontKey>,
): Promise<FontCache> {
  const entries = await Promise.all(
    [...keys].map(
      async (key) => [key, await document.embedFont(files[key])] as const,
    ),
  );
  return new Map(entries);
}

function findMissingCharacters(
  pages: readonly Page[],
  fonts: FontCache,
): string[] {
  const characterSets = new Map<PDFFont, ReadonlySet<number>>();
  const supports = (font: PDFFont, character: string): boolean => {
    let characters = characterSets.get(font);
    if (!characters) {
      characters = new Set(font.getCharacterSet());
      characterSets.set(font, characters);
    }
    return characters.has(character.codePointAt(0) ?? 0);
  };
  const missing = new Set<string>();
  for (const page of pages) {
    for (const line of page.lines) {
      for (const run of line.runs) {
        const font = fontFor(fonts, run.style);
        for (const character of run.text) {
          if (!supports(font, character)) missing.add(character);
        }
      }
    }
  }
  return [...missing];
}

function fontKey(style: TextStyle): FontKey {
  if (style.bold && style.italic) return "boldItalic";
  if (style.bold) return "bold";
  if (style.italic) return "italic";
  return "regular";
}

function fontFor(fonts: FontCache, style: TextStyle): PDFFont {
  const font = fonts.get(fontKey(style)) ?? fonts.get("regular");
  if (!font) throw new Error("The regular font was not embedded.");
  return font;
}

function drawPage(pdfPage: PDFPage, page: Page, fonts: FontCache): void {
  if (page.numberLabel) drawPageNumber(pdfPage, page.numberLabel, fonts);
  for (const line of page.lines) drawLine(pdfPage, line, fonts);
}

function drawPageNumber(
  pdfPage: PDFPage,
  label: string,
  fonts: FontCache,
): void {
  const font = fontFor(fonts, PLAIN);
  pdfPage.drawText(label, {
    x: TEXT_RIGHT_EDGE - font.widthOfTextAtSize(label, FONT_SIZE),
    y: PAGE_NUMBER_BASELINE,
    size: FONT_SIZE,
    font,
    color: INK,
  });
}

function drawLine(pdfPage: PDFPage, line: PageLine, fonts: FontCache): void {
  const y = PAGE_HEIGHT - TOP_MARGIN - line.row * LINE_HEIGHT - BASELINE_OFFSET;
  let x = LEFT_MARGIN + line.column * CHARACTER_WIDTH;
  for (const run of line.runs) x += drawRun(pdfPage, run, x, y, fonts);
}

function drawRun(
  pdfPage: PDFPage,
  run: StyledRun,
  x: number,
  y: number,
  fonts: FontCache,
): number {
  const font = fontFor(fonts, run.style);
  const width = font.widthOfTextAtSize(run.text, FONT_SIZE);
  pdfPage.drawText(run.text, { x, y, size: FONT_SIZE, font, color: INK });
  if (run.style.underline) {
    pdfPage.drawLine({
      start: { x, y: y - UNDERLINE_OFFSET },
      end: { x: x + width, y: y - UNDERLINE_OFFSET },
      thickness: UNDERLINE_THICKNESS,
      color: INK,
    });
  }
  return width;
}
