import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { layoutScript } from "../../src/export/layout";
import { renderPdf } from "../../src/export/pdf";
import { layoutTitlePage } from "../../src/export/titlePage";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";

describe("renderPdf", () => {
  it("writes a US Letter page for the title page and each script page", async () => {
    const pages = [
      layoutTitlePage({ title: "The Drawer", author: "Mike" }, "draft"),
      ...layoutScript([
        "INT. KITCHEN - NIGHT",
        "",
        "She *never* _lies_.",
        "",
        "===",
        "",
        "***END***",
      ]),
    ];
    const { bytes } = await renderPdf(pages, COURIER_PRIME, {
      title: "The Drawer",
      author: "Mike",
    });

    const document = await PDFDocument.load(bytes);
    expect(document.getPageCount()).toBe(3);
    expect(document.getPage(0).getSize()).toEqual({ width: 612, height: 792 });
    expect(document.getTitle()).toBe("The Drawer");
    expect(document.getAuthor()).toBe("Mike");
  });

  it("lists the characters Courier Prime can't print, once each", async () => {
    const pages = layoutScript([
      "Café → Москва → *日本* 🎬",
      "",
      "“Done…” — résumé",
    ]);
    const { missingCharacters } = await renderPdf(pages, COURIER_PRIME, {
      title: "Glyphs",
      author: null,
    });
    expect(missingCharacters).toEqual([
      "→",
      "М",
      "о",
      "с",
      "к",
      "в",
      "а",
      "日",
      "本",
      "🎬",
    ]);
  });
});
