# Future: Our own PDF writer

**Status: shipped 2026-12-09; Adobe Acrobat check pending.** pdf-lib and
`@pdf-lib/fontkit` are replaced by `export/trueType.ts` and
`export/pdfWriter.ts`. `main.js` went from 1,822 KB to 451 KB, PDF
rendering got about 10 times faster, and a 120-page script's PDF went
from 325 KB to 237 KB.

Checked by hand on 2026-12-09: Obsidian's PDF viewer on desktop and on a
phone, and Chrome. The export looks right, and searching, highlighting,
and copying text work. macOS PDFKit renders it the same as the pdf-lib
export, pixel for pixel. pdf.js and qpdf now check a long export in the
tests (`tests/export/pdfViewers.test.ts`). Not yet checked: Adobe Acrobat
Reader and iOS Files / Quick Look.

On iOS 15 to 16.3 (Obsidian's minimum is iOS 15; Safari has
`CompressionStream` from 16.4) the PDF is written uncompressed, about 3.8
times larger: 1.1 MB instead of 292 KB for 180 pages. The current design
is in [DESIGN.md](../DESIGN.md#pdf-export); this page is kept as the
record of the plan.

## Why

`main.js` is about 1.8 MB. About 1.3 MB of it is PDF libraries:

| Part                      | In `main.js` |
| ------------------------- | ------------ |
| `@pdf-lib/fontkit`        | 917 KB       |
| Courier Prime (base64)    | 397 KB       |
| `pdf-lib`                 | 222 KB       |
| `@pdf-lib/standard-fonts` | 127 KB       |
| `pako`                    | 45 KB        |
| Our own code              | 33 KB        |

Since `d5252d9` they load on first export, not at startup, but every
install still downloads and parses them. pdf-lib's last release was in 2021. With our own writer `main.js` should be about 450 KB (fonts plus our
code).

## What we already have

- **Layout is done.** `export/layout.ts` and `export/titlePage.ts` place
  every line at a row and column on a 55 × 60 grid (`export/page.ts`).
  `export/pdf.ts` only turns rows and columns into points and draws runs.
- **The font is monospaced.** Every Courier Prime glyph has the same
  advance, 1228 of 2048 units (600 in PDF's 1000-unit space), except a
  few zero-width marks. No text measuring is needed.
- **Font bytes** for the four faces (`fonts/courierPrime.ts`), and a
  style → face mapping (`fontKey` in `pdf.ts`).
- **Tests** that read the PDF back (`tests/export/pdf.test.ts`) and the
  export benchmark (`tests/performance/longScripts.perf.ts`).

Facts about the bundled fonts (checked 2026-12-09): `unitsPerEm` 2048,
415 or 416 glyphs, `cmap` subtables (0,3) and (3,1), both format 4 (no
format 12 needed), and each face compresses with deflate to 33 to 39 KB.

## What to build

### `export/trueType.ts` (pure, about 100 lines)

Reads what a PDF needs from a TrueType file:

- The table directory.
- `cmap` format 4 from the (3,1) subtable: code point → glyph ID. A code
  point with no glyph (glyph 0) is a missing character.
- `head`: `unitsPerEm`, font bounding box.
- `hhea` and `hmtx`: advance widths, to find zero-width glyphs and to
  check the monospaced width rather than assume it.
- `OS/2`: ascender, descender, cap height (`sCapHeight`, version ≥ 2),
  weight class.
- `post`: italic angle, `isFixedPitch`.
- `name`: the PostScript name (name ID 6), for `/BaseFont`.

Throws a clear error on a malformed or unsupported font. Unit tests run
against the four bundled faces.

### `export/pdfWriter.ts` (about 200 lines)

Writes a PDF 1.7 file from pages of placed runs:

- **Objects and file structure:** header with a binary comment line,
  numbered indirect objects, cross-reference table with exact byte
  offsets, trailer with `/Root`, `/Info`, and `/ID`.
- **Info:** `/Title`, `/Author`, `/Creator`, `/Producer` as PDF text
  strings: plain literal strings when ASCII (escape `\`, `(`, `)`),
  otherwise UTF-16BE with a byte-order mark, as hex.
- **Pages:** US Letter, 612 × 792; one content stream per page.
- **Fonts, per face actually used:** a `Type0` font with
  `/Encoding /Identity-H`, a `CIDFontType2` descendant with
  `/CIDToGIDMap /Identity`, `/DW 600` and a `/W` array for zero-width
  glyphs, a `FontDescriptor` (flags: fixed pitch, nonsymbolic, italic
  where it applies; `/ItalicAngle`, `/Ascent`, `/Descent`, `/CapHeight`,
  `/StemV`, `/FontBBox` scaled to 1000 units), and the whole `.ttf` as
  `/FontFile2`. No subsetting: a face costs 33 to 39 KB once compressed.
- **`/ToUnicode` CMap** per face, mapping each glyph used back to its
  code point, so text in the PDF can be searched and copied.
- **Text:** `BT /F1 12 Tf x y Td <glyph IDs as 4-digit hex> Tj ET` per
  run, in black. A missing character draws glyph 0 (an empty box, as
  now) and is reported.
- **Underline:** a filled rectangle or a stroked line under the run, at
  the offset and thickness `pdf.ts` uses now.
- **Compression:** content streams and font files with
  `CompressionStream("deflate")` (zlib format, which is what
  `/FlateDecode` expects), checked for at run time. Where it's missing,
  write the streams uncompressed. Check Obsidian mobile's minimum iOS
  version against `CompressionStream` support (Safari 16.4).

### Swap it in

- `export/pdf.ts` keeps `renderPdf(pages, fontFiles, info)` and
  `RenderedPdf`, so `obsidian/pdfExport.ts` doesn't change.
- `findMissingCharacters` uses the `cmap` from `trueType.ts`.
- Remove `pdf-lib` and `@pdf-lib/fontkit` from `dependencies`. Keep
  `pdf-lib` as a devDependency only if the tests still use it to read
  PDFs back; otherwise check the output structurally.
- Keep the `import()` of `export/pdf.ts` in `pdfExport.ts`.
- Update DESIGN.md (PDF export, Architecture, Tooling, Decisions → Bundle)
  and this file's status.

## Tests

- `trueType.ts`: metrics and `cmap` lookups for all four faces, glyph 0
  for an unmapped code point, an error for a truncated file.
- `pdfWriter.ts`: the cross-reference offsets match where each object
  starts; strings are escaped and UTF-16 titles round-trip; streams
  inflate to their content; only the faces used are embedded.
- Keep the existing `pdf.test.ts` cases (page count, page size, title,
  author, missing characters). Add: the text of a page reads back
  through `/ToUnicode`, and a title in Cyrillic or with accents.
- Run `npm run bench` before and after; export time must not get worse.

## Checking by hand

Viewers differ, and this is the riskiest part. Export a long test script
(made-up text, never the user's own scripts) with bold, italic,
bold italic, underline, accented letters, a non-Latin title, and missing
characters, then open it in:

- Obsidian's own PDF viewer, desktop and phone.
- macOS Preview, and iOS Files / Quick Look.
- Adobe Acrobat Reader (it complains about structural errors others
  forgive).
- A browser (Chrome's PDF viewer).

In each, check: the text looks the same as today's export, searching
finds a word, copying a line pastes the right text, document properties
show the title and author, and there's no repair warning. Also check the
PDF with `qpdf --check` if available.

## Done when

- `npm run check` passes, and the dependencies list has no PDF library.
- `main.js` is under 500 KB.
- Exports look the same as before in every viewer above.
- A typical script's PDF is no more than about 100 KB larger than today's.
