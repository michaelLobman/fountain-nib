import { COLUMNS_PER_LINE } from "./page";
import type { Page, PageLine } from "./page";
import { textWidth, writePdf } from "./pdfWriter";
import type { PdfLine, PdfPage, PdfText } from "./pdfWriter";
import { parseTrueType } from "./trueType";
import type { TrueTypeFont } from "./trueType";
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
type Fonts = (style: TextStyle) => TrueTypeFont;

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
const CREATOR = "Fountain Nib";
const MISSING_GLYPH = 0;

export async function renderPdf(
  pages: readonly Page[],
  fontFiles: FontFiles,
  info: DocumentInfo,
): Promise<RenderedPdf> {
  const fonts = fontLoader(fontFiles);
  const bytes = await writePdf(
    pages.map((page) => pdfPage(page, fonts)),
    {
      title: info.title,
      author: info.author,
      creator: CREATOR,
      producer: CREATOR,
      created: new Date(),
    },
  );
  return { bytes, missingCharacters: findMissingCharacters(pages, fonts) };
}

function fontLoader(files: FontFiles): Fonts {
  const parsed = new Map<FontKey, TrueTypeFont>();
  return (style) => {
    const key = fontKey(style);
    let font = parsed.get(key);
    if (!font) {
      font = parseTrueType(files[key]);
      parsed.set(key, font);
    }
    return font;
  };
}

function fontKey(style: TextStyle): FontKey {
  if (style.bold && style.italic) return "boldItalic";
  if (style.bold) return "bold";
  if (style.italic) return "italic";
  return "regular";
}

function findMissingCharacters(pages: readonly Page[], fonts: Fonts): string[] {
  const missing = new Set<string>();
  for (const page of pages) {
    for (const line of page.lines) {
      for (const run of line.runs) {
        const font = fonts(run.style);
        for (const character of run.text) {
          const codePoint = character.codePointAt(0) ?? 0;
          if (font.glyphId(codePoint) === MISSING_GLYPH) missing.add(character);
        }
      }
    }
  }
  return [...missing];
}

interface PageDrawing {
  readonly texts: PdfText[];
  readonly lines: PdfLine[];
}

function pdfPage(page: Page, fonts: Fonts): PdfPage {
  const drawing: PageDrawing = { texts: [], lines: [] };
  if (page.numberLabel) drawPageNumber(drawing, page.numberLabel, fonts);
  for (const line of page.lines) drawLine(drawing, line, fonts);
  return { width: PAGE_WIDTH, height: PAGE_HEIGHT, ...drawing };
}

function drawPageNumber(
  drawing: PageDrawing,
  label: string,
  fonts: Fonts,
): void {
  const font = fonts(PLAIN);
  drawing.texts.push({
    font,
    size: FONT_SIZE,
    x: TEXT_RIGHT_EDGE - textWidth(font, label, FONT_SIZE),
    y: PAGE_NUMBER_BASELINE,
    text: label,
  });
}

function drawLine(drawing: PageDrawing, line: PageLine, fonts: Fonts): void {
  const y = PAGE_HEIGHT - TOP_MARGIN - line.row * LINE_HEIGHT - BASELINE_OFFSET;
  let x = LEFT_MARGIN + line.column * CHARACTER_WIDTH;
  for (const run of line.runs) x += drawRun(drawing, run, x, y, fonts);
}

function drawRun(
  drawing: PageDrawing,
  run: StyledRun,
  x: number,
  y: number,
  fonts: Fonts,
): number {
  const font = fonts(run.style);
  const width = textWidth(font, run.text, FONT_SIZE);
  drawing.texts.push({ font, size: FONT_SIZE, x, y, text: run.text });
  if (run.style.underline) {
    drawing.lines.push({
      from: { x, y: y - UNDERLINE_OFFSET },
      to: { x: x + width, y: y - UNDERLINE_OFFSET },
      thickness: UNDERLINE_THICKNESS,
    });
  }
  return width;
}
