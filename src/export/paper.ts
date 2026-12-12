export const PAPER_SIZES = ["letter", "a4"] as const;

export type PaperSize = (typeof PAPER_SIZES)[number];

export interface Paper {
  readonly width: number;
  readonly height: number;
  readonly linesPerPage: number;
}

export const PAPERS: Readonly<Record<PaperSize, Paper>> = {
  letter: { width: 612, height: 792, linesPerPage: 55 },
  a4: { width: 595.276, height: 841.89, linesPerPage: 59 },
};

export const LINES_KEPT_FOR_MORE = 1;
export const POINTS_PER_INCH = 72;
export const CHARACTERS_PER_INCH = 10;
export const LEFT_MARGIN_INCHES = 1.5;
const LEFT_MARGIN_COLUMNS = LEFT_MARGIN_INCHES * CHARACTERS_PER_INCH;

export function textLinesPerPage({ linesPerPage }: Paper): number {
  return linesPerPage - LINES_KEPT_FOR_MORE;
}

export function pageCenteredWidth({ width }: Paper): number {
  const columnsAcrossPage = (width / POINTS_PER_INCH) * CHARACTERS_PER_INCH;
  return Math.round(columnsAcrossPage - 2 * LEFT_MARGIN_COLUMNS);
}

export function isPaperSize(value: unknown): value is PaperSize {
  return PAPER_SIZES.some((size) => size === value);
}
