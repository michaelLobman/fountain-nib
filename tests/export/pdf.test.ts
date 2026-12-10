import { describe, expect, it } from "vitest";
import { layoutScript } from "../../src/export/layout";
import { renderPdf } from "../../src/export/pdf";
import { layoutTitlePage } from "../../src/export/titlePage";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";
import {
  infoString,
  objectsOfType,
  pageAt,
  pageContent,
  pageObjects,
  pageText,
  readPdf,
} from "../support/pdfReader";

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

    const pdf = await readPdf(bytes);
    expect(pageObjects(pdf)).toHaveLength(3);
    expect(pageAt(pdf, 0).dictionary).toContain("/MediaBox [0 0 612 792]");
    expect(infoString(pdf, "Title")).toBe("The Drawer");
    expect(infoString(pdf, "Author")).toBe("Mike");
    expect(infoString(pdf, "Creator")).toBe("Fountain Nib");
  });

  it("writes the page's text so it can be searched and copied", async () => {
    const pages = layoutScript([
      "INT. KITCHEN - NIGHT",
      "",
      "Mara opens the café drawer. *Empty.*",
    ]);
    const { bytes } = await renderPdf(pages, COURIER_PRIME, {
      title: "Drawer",
      author: null,
    });
    const pdf = await readPdf(bytes);
    expect(pageText(pdf, pageAt(pdf, 0)).split("\n")).toEqual([
      "INT. KITCHEN - NIGHT",
      "Mara opens the café drawer. ",
      "Empty.",
    ]);
  });

  it("places text on the grid and numbers pages from page 2", async () => {
    const pages = layoutScript(["Mara waits.", "", "===", "", "Jonah waits."]);
    const { bytes } = await renderPdf(pages, COURIER_PRIME, {
      title: "Waiting",
      author: null,
    });
    const pdf = await readPdf(bytes);
    expect(pageContent(pdf, pageAt(pdf, 0))).toContain("108 711 Td");
    expect(pageText(pdf, pageAt(pdf, 1)).split("\n")).toEqual([
      "2.",
      "Jonah waits.",
    ]);
  });

  it("underlines underlined text", async () => {
    const pages = layoutScript(["She _never_ lies."]);
    const { bytes } = await renderPdf(pages, COURIER_PRIME, {
      title: "Lies",
      author: null,
    });
    const pdf = await readPdf(bytes);
    expect(pageContent(pdf, pageAt(pdf, 0))).toMatch(
      /0\.6 w 136\.\d+ 709\.2 m 172\.\d+ 709\.2 l S/,
    );
  });

  it("embeds only the Courier Prime faces the script uses", async () => {
    const pages = layoutScript(["Plain words, then **bold** ones."]);
    const { bytes } = await renderPdf(pages, COURIER_PRIME, {
      title: "Faces",
      author: null,
    });
    const pdf = await readPdf(bytes);
    const names = objectsOfType(pdf, "FontDescriptor").map(
      (descriptor) => /\/FontName \/(\S+)/.exec(descriptor.dictionary)?.[1],
    );
    expect(names).toEqual(["CourierPrime-Regular", "CourierPrime-Bold"]);
  });

  it("keeps a title in Cyrillic or with accents", async () => {
    const { bytes } = await renderPdf([], COURIER_PRIME, {
      title: "Тайна ящика — Café Noël",
      author: "Zoë",
    });
    const pdf = await readPdf(bytes);
    expect(infoString(pdf, "Title")).toBe("Тайна ящика — Café Noël");
    expect(infoString(pdf, "Author")).toBe("Zoë");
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
