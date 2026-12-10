/// <reference types="node" />
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { getDocument, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";
import { renderPdf } from "../../src/export/pdf";
import { layoutScriptDocument } from "../../src/export/scriptDocument";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";
import { longScript } from "../support/longScript";

// tests/support/pdfReader.ts reads back exactly what our writer writes, so it
// can't tell whether other software accepts the file. These tests open an
// export with readers we didn't write: pdf.js (Obsidian's PDF viewer) always,
// and qpdf's structural check where qpdf is installed. CI sets REQUIRE_QPDF so
// the qpdf check can't be skipped there.

const PAGES = 120;
const hasQpdf = spawnSync("qpdf", ["--version"]).status === 0;

let bytes: Uint8Array;
let pageCount: number;

beforeAll(async () => {
  const { pages, info } = layoutScriptDocument(
    longScript(PAGES),
    undefined,
    "Long Script",
  );
  pageCount = pages.length;
  ({ bytes } = await renderPdf(pages, COURIER_PRIME, info));
});

describe("pdf.js", () => {
  const warnings: string[] = [];

  beforeAll(() => {
    for (const method of ["log", "warn"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        warnings.push(args.join(" "));
      });
    }
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it("opens a long export without warnings, with its pages and text", async () => {
    const loading = getDocument({
      data: bytes.slice(),
      stopAtErrors: true,
      verbosity: VerbosityLevel.WARNINGS,
    });
    const pdf = await loading.promise;
    const { info } = await pdf.getMetadata();
    const firstScriptPage = await (await pdf.getPage(2)).getTextContent();
    const lastPage = await (await pdf.getPage(pdf.numPages)).getTextContent();
    const text = (content: typeof lastPage): string =>
      content.items.map((item) => ("str" in item ? item.str : "")).join("\n");

    expect(pdf.numPages).toBe(pageCount);
    expect(info).toMatchObject({
      Title: "Long Script",
      Creator: "Fountain Nib",
    });
    expect(text(firstScriptPage)).toContain("INT. KITCHEN 1 - NIGHT");
    expect(text(lastPage)).toContain(`${String(pageCount - 1)}.`);
    await loading.destroy();
    expect(warnings).toEqual([]);
  });
});

describe("qpdf", () => {
  it("is installed where CI requires it", () => {
    if (process.env.REQUIRE_QPDF) expect(hasQpdf).toBe(true);
  });

  it.skipIf(!hasQpdf)("finds no structural errors in a long export", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "fountain-nib-"));
    try {
      const file = path.join(dir, "export.pdf");
      writeFileSync(file, bytes);
      const output = execFileSync("qpdf", ["--check", file], {
        encoding: "utf8",
      });
      expect(output).toContain("No syntax or stream encoding errors");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
