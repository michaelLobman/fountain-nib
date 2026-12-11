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

export function isPaperSize(value: unknown): value is PaperSize {
  return PAPER_SIZES.some((size) => size === value);
}
