import type { Page, PageLine } from "./page";
import {
  CHARACTERS_PER_INCH,
  LEFT_MARGIN_INCHES,
  POINTS_PER_INCH,
} from "./paper";
import type { Paper } from "./paper";
import { textWidth, writePdf } from "./pdfWriter";
import type { PdfLine, PdfPage, PdfText, WrittenPdf } from "./pdfWriter";
import { parseTrueType } from "./trueType";
import type { TrueTypeFont } from "./trueType";
import type { FontFiles } from "../fonts/fontFiles";
import { PLAIN } from "../fountain/inlineText";
import type { StyledRun, TextStyle } from "../fountain/inlineText";

export interface DocumentInfo {
  readonly title: string;
  readonly author: string | null;
}

export type RenderedPdf = WrittenPdf;

type FontKey = keyof FontFiles;
type Fonts = (style: TextStyle) => TrueTypeFont;

const LEFT_MARGIN = LEFT_MARGIN_INCHES * POINTS_PER_INCH;
const TOP_MARGIN = 1 * POINTS_PER_INCH;
const FONT_SIZE = 12;
const LINE_HEIGHT = 12;
const BASELINE_OFFSET = 9;
const PAGE_NUMBER_TOP = 0.5 * POINTS_PER_INCH;
const CHARACTER_WIDTH = POINTS_PER_INCH / CHARACTERS_PER_INCH;
const PAGE_NUMBER_RIGHT_EDGE = 7.25 * POINTS_PER_INCH;
const UNDERLINE_OFFSET = 1.8;
const UNDERLINE_THICKNESS = 0.6;
const CREATOR = "Fountain Nib";

export async function renderPdf(
  pages: readonly Page[],
  fontFiles: FontFiles,
  info: DocumentInfo,
  paper: Paper,
): Promise<RenderedPdf> {
  const fonts = fontLoader(fontFiles);
  return writePdf(
    pages.map((page) => pdfPage(page, paper, fonts)),
    {
      title: info.title,
      author: info.author,
      creator: CREATOR,
      producer: CREATOR,
      created: new Date(),
    },
  );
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

interface PageDrawing {
  readonly height: number;
  readonly texts: PdfText[];
  readonly lines: PdfLine[];
}

function pdfPage(page: Page, paper: Paper, fonts: Fonts): PdfPage {
  const drawing: PageDrawing = { height: paper.height, texts: [], lines: [] };
  if (page.numberLabel) drawPageNumber(drawing, page.numberLabel, fonts);
  for (const line of page.lines) drawLine(drawing, line, fonts);
  return { width: paper.width, ...drawing };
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
    x: PAGE_NUMBER_RIGHT_EDGE - textWidth(font, label, FONT_SIZE),
    y: drawing.height - PAGE_NUMBER_TOP - BASELINE_OFFSET,
    text: label,
  });
}

function drawLine(drawing: PageDrawing, line: PageLine, fonts: Fonts): void {
  const y =
    drawing.height - TOP_MARGIN - line.row * LINE_HEIGHT - BASELINE_OFFSET;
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
