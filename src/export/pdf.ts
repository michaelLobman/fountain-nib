import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb } from "pdf-lib";
import type { PDFFont, PDFPage } from "pdf-lib";
import { COLUMNS_PER_LINE } from "./page";
import type { Page, PageLine } from "./page";
import { PLAIN } from "./styledText";
import type { StyledRun, TextStyle } from "./styledText";

export interface FontFiles {
  readonly regular: Uint8Array;
  readonly bold: Uint8Array;
  readonly italic: Uint8Array;
  readonly boldItalic: Uint8Array;
}

export interface DocumentInfo {
  readonly title: string;
  readonly author: string | null;
}

type FontKey = keyof FontFiles;
type FontCache = ReadonlyMap<FontKey, PDFFont>;

const POINTS_PER_INCH = 72;
const PAGE_WIDTH = 8.5 * POINTS_PER_INCH;
const PAGE_HEIGHT = 11 * POINTS_PER_INCH;
const LEFT_MARGIN = 1.5 * POINTS_PER_INCH;
const TOP_MARGIN = 1 * POINTS_PER_INCH;
const PAGE_NUMBER_BASELINE = PAGE_HEIGHT - 0.5 * POINTS_PER_INCH - 9;
const FONT_SIZE = 12;
const LINE_HEIGHT = 12;
const BASELINE_OFFSET = 9;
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
): Promise<Uint8Array> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  setDocumentInfo(document, info);
  const fonts = await embedFonts(document, fontFiles, fontKeysUsed(pages));
  for (const page of pages)
    drawPage(document.addPage([PAGE_WIDTH, PAGE_HEIGHT]), page, fonts);
  return document.save();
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
