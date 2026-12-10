import type { TrueTypeFont } from "./trueType";

export interface PdfPoint {
  readonly x: number;
  readonly y: number;
}

export interface PdfText extends PdfPoint {
  readonly font: TrueTypeFont;
  readonly size: number;
  readonly text: string;
}

export interface PdfLine {
  readonly from: PdfPoint;
  readonly to: PdfPoint;
  readonly thickness: number;
}

export interface PdfPage {
  readonly width: number;
  readonly height: number;
  readonly texts: readonly PdfText[];
  readonly lines: readonly PdfLine[];
}

export interface PdfInfo {
  readonly title: string;
  readonly author: string | null;
  readonly creator: string;
  readonly producer: string;
  readonly created: Date;
}

export interface WrittenPdf {
  readonly bytes: Uint8Array;
  readonly missingCharacters: readonly string[];
}

interface EmbeddedFace {
  readonly font: TrueTypeFont;
  readonly resourceName: string;
  readonly textOfGlyph: Map<number, string>;
}

interface DrawnGlyphs {
  readonly faces: Map<TrueTypeFont, EmbeddedFace>;
  readonly missing: Set<string>;
}

interface PdfStream {
  readonly entries: string;
  readonly data: Uint8Array<ArrayBuffer>;
}

interface FaceStreams {
  readonly fontFile: PdfStream;
  readonly toUnicode: PdfStream;
}

const PDF_UNITS_PER_EM = 1000;
const MISSING_GLYPH = 0;
const BINARY_MARKER = [0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a];
const FIXED_PITCH_FLAG = 1 << 0;
const NONSYMBOLIC_FLAG = 1 << 5;
const ITALIC_FLAG = 1 << 6;
const MAPPINGS_PER_BLOCK = 100;
const ID_BYTES = 16;
const PLAIN_TEXT_STRING = /^[\x20-\x7e]*$/;
const NAME_DELIMITERS = new Set(Array.from("()<>[]{}/%#"));
const encoder = new TextEncoder();

export function textWidth(
  font: TrueTypeFont,
  text: string,
  size: number,
): number {
  let units = 0;
  for (const character of text) {
    units += font.advanceWidth(font.glyphId(character.codePointAt(0) ?? 0));
  }
  return (units * size) / font.unitsPerEm;
}

// Every stream is compressed before anything is written, so objects land
// in the file in the same order on every export.
export async function writePdf(
  pages: readonly PdfPage[],
  info: PdfInfo,
): Promise<WrittenPdf> {
  const drawn: DrawnGlyphs = { faces: new Map(), missing: new Set() };
  const drawnPages = pages.map((page) => ({
    page,
    content: pageContent(page, drawn),
  }));
  const [pageStreams, faceStreams] = await Promise.all([
    Promise.all(
      drawnPages.map(async ({ page, content }) => ({
        page,
        stream: await compressed(content, ""),
      })),
    ),
    Promise.all(
      [...drawn.faces.values()].map(async (face) => ({
        face,
        streams: await compressFace(face),
      })),
    ),
  ]);

  const file = new PdfFile();
  const catalog = file.allocate();
  const pageTree = file.allocate();
  const resources = file.allocate();
  const infoObject = file.allocate();
  const pageObjects = pageStreams.map(({ page, stream }) =>
    writePage(file, page, stream, pageTree, resources),
  );
  const fontObjects = faceStreams.map(
    ({ face, streams }) =>
      `/${face.resourceName} ${ref(writeFace(file, face, streams))}`,
  );

  file.writeObject(resources, `<< /Font << ${fontObjects.join(" ")} >> >>`);
  file.writeObject(
    pageTree,
    `<< /Type /Pages /Kids [${pageObjects.map(ref).join(" ")}] /Count ${String(pages.length)} >>`,
  );
  file.writeObject(catalog, `<< /Type /Catalog /Pages ${ref(pageTree)} >>`);
  file.writeObject(infoObject, infoDictionary(info));
  return {
    bytes: file.finish(catalog, infoObject),
    missingCharacters: [...drawn.missing],
  };
}

function writePage(
  file: PdfFile,
  page: PdfPage,
  stream: PdfStream,
  pageTree: number,
  resources: number,
): number {
  const pageObject = file.allocate();
  const content = file.allocate();
  file.writeObject(
    pageObject,
    `<< /Type /Page /Parent ${ref(pageTree)} ` +
      `/MediaBox [0 0 ${num(page.width)} ${num(page.height)}] ` +
      `/Resources ${ref(resources)} /Contents ${ref(content)} >>`,
  );
  file.writeStream(content, stream);
  return pageObject;
}

function pageContent(page: PdfPage, drawn: DrawnGlyphs): string {
  const operations = ["0 g 0 G"];
  for (const text of page.texts) {
    const face = faceFor(text.font, drawn.faces);
    operations.push(
      `BT /${face.resourceName} ${num(text.size)} Tf ` +
        `${num(text.x)} ${num(text.y)} Td <${encodeGlyphs(text.text, face, drawn.missing)}> Tj ET`,
    );
  }
  for (const line of page.lines) {
    operations.push(
      `${num(line.thickness)} w ${num(line.from.x)} ${num(line.from.y)} m ` +
        `${num(line.to.x)} ${num(line.to.y)} l S`,
    );
  }
  return operations.join("\n");
}

function faceFor(
  font: TrueTypeFont,
  faces: DrawnGlyphs["faces"],
): EmbeddedFace {
  let face = faces.get(font);
  if (!face) {
    face = {
      font,
      resourceName: `F${String(faces.size + 1)}`,
      textOfGlyph: new Map(),
    };
    faces.set(font, face);
  }
  return face;
}

function encodeGlyphs(
  text: string,
  face: EmbeddedFace,
  missing: Set<string>,
): string {
  let hex = "";
  for (const character of text) {
    const glyph = face.font.glyphId(character.codePointAt(0) ?? 0);
    if (glyph === MISSING_GLYPH) missing.add(character);
    else if (!face.textOfGlyph.has(glyph)) {
      face.textOfGlyph.set(glyph, character);
    }
    hex += hex4(glyph);
  }
  return hex;
}

async function compressFace(face: EmbeddedFace): Promise<FaceStreams> {
  const { bytes } = face.font;
  const [fontFile, toUnicode] = await Promise.all([
    compressed(bytes, `/Length1 ${String(bytes.length)}`),
    compressed(toUnicodeCMap(face.textOfGlyph), ""),
  ]);
  return { fontFile, toUnicode };
}

function writeFace(
  file: PdfFile,
  face: EmbeddedFace,
  streams: FaceStreams,
): number {
  const { font } = face;
  const type0 = file.allocate();
  const cidFont = file.allocate();
  const descriptor = file.allocate();
  const fontFile = file.allocate();
  const toUnicode = file.allocate();
  const baseFont = pdfName(font.postScriptName);
  file.writeObject(
    type0,
    `<< /Type /Font /Subtype /Type0 /BaseFont ${baseFont} /Encoding /Identity-H ` +
      `/DescendantFonts [${ref(cidFont)}] /ToUnicode ${ref(toUnicode)} >>`,
  );
  file.writeObject(
    cidFont,
    `<< /Type /Font /Subtype /CIDFontType2 /BaseFont ${baseFont} ` +
      `/CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> ` +
      `/FontDescriptor ${ref(descriptor)} ${glyphWidths(font)} /CIDToGIDMap /Identity >>`,
  );
  file.writeObject(descriptor, fontDescriptor(font, baseFont, fontFile));
  file.writeStream(fontFile, streams.fontFile);
  file.writeStream(toUnicode, streams.toUnicode);
  return type0;
}

function fontDescriptor(
  font: TrueTypeFont,
  baseFont: string,
  fontFile: number,
): string {
  const scale = (units: number): string =>
    num(Math.round((units * PDF_UNITS_PER_EM) / font.unitsPerEm));
  const box = font.boundingBox;
  const flags =
    NONSYMBOLIC_FLAG |
    (font.isFixedPitch ? FIXED_PITCH_FLAG : 0) |
    (font.italicAngle !== 0 ? ITALIC_FLAG : 0);
  return (
    `<< /Type /FontDescriptor /FontName ${baseFont} /Flags ${String(flags)} ` +
    `/FontBBox [${[box.xMin, box.yMin, box.xMax, box.yMax].map(scale).join(" ")}] ` +
    `/ItalicAngle ${num(font.italicAngle)} /Ascent ${scale(font.ascender)} ` +
    `/Descent ${scale(font.descender)} /CapHeight ${scale(font.capHeight)} ` +
    `/StemV ${String(stemWidth(font.weightClass))} /FontFile2 ${ref(fontFile)} >>`
  );
}

function stemWidth(weightClass: number): number {
  return Math.round(10 + (220 * (weightClass - 50)) / 900);
}

function glyphWidths(font: TrueTypeFont): string {
  const widths = Array.from({ length: font.glyphCount }, (_, glyph) =>
    num((font.advanceWidth(glyph) * PDF_UNITS_PER_EM) / font.unitsPerEm),
  );
  const defaultWidth = mostCommon(widths);
  const exceptions = widths.flatMap((width, glyph) =>
    width === defaultWidth ? [] : [`${String(glyph)} [${width}]`],
  );
  return `/DW ${defaultWidth} /W [${exceptions.join(" ")}]`;
}

function mostCommon(values: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let best = "";
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) [best, bestCount] = [value, count];
  }
  return best;
}

function toUnicodeCMap(textOfGlyph: ReadonlyMap<number, string>): string {
  const mappings = [...textOfGlyph]
    .sort(([a], [b]) => a - b)
    .map(([glyph, text]) => `<${hex4(glyph)}> <${utf16Hex(text)}>`);
  const blocks: string[] = [];
  for (let i = 0; i < mappings.length; i += MAPPINGS_PER_BLOCK) {
    const block = mappings.slice(i, i + MAPPINGS_PER_BLOCK);
    blocks.push(
      `${String(block.length)} beginbfchar\n${block.join("\n")}\nendbfchar`,
    );
  }
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Adobe-Identity-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange",
    ...blocks,
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n");
}

function infoDictionary(info: PdfInfo): string {
  const date = pdfTextString(pdfDate(info.created));
  const entries = [
    `/Title ${pdfTextString(info.title)}`,
    info.author === null ? "" : `/Author ${pdfTextString(info.author)}`,
    `/Creator ${pdfTextString(info.creator)}`,
    `/Producer ${pdfTextString(info.producer)}`,
    `/CreationDate ${date} /ModDate ${date}`,
  ];
  return `<< ${entries.filter((entry) => entry !== "").join(" ")} >>`;
}

function pdfDate(date: Date): string {
  const digits = date.toISOString().replace(/\D/g, "").slice(0, 14);
  return `D:${digits}Z`;
}

function pdfTextString(text: string): string {
  if (PLAIN_TEXT_STRING.test(text)) {
    return `(${text.replace(/[\\()]/g, "\\$&")})`;
  }
  return `<FEFF${utf16Hex(text)}>`;
}

function pdfName(name: string): string {
  let escaped = "";
  for (const byte of encoder.encode(name)) {
    const character = String.fromCharCode(byte);
    const isRegular =
      byte > 0x20 && byte < 0x7f && !NAME_DELIMITERS.has(character);
    escaped += isRegular ? character : `#${hex2(byte)}`;
  }
  return `/${escaped}`;
}

function utf16Hex(text: string): string {
  let hex = "";
  for (let i = 0; i < text.length; i++) hex += hex4(text.charCodeAt(i));
  return hex;
}

function hex2(value: number): string {
  return value.toString(16).toUpperCase().padStart(2, "0");
}

function hex4(value: number): string {
  return value.toString(16).toUpperCase().padStart(4, "0");
}

function num(value: number): string {
  if (!Number.isFinite(value)) {
    throw new RangeError(`Can't write ${String(value)} in a PDF.`);
  }
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded === 0 ? 0 : rounded);
}

function ref(object: number): string {
  return `${String(object)} 0 R`;
}

async function compressed(
  content: string | Uint8Array<ArrayBuffer>,
  entries: string,
): Promise<PdfStream> {
  const data = typeof content === "string" ? encoder.encode(content) : content;
  if (typeof CompressionStream !== "function") return { entries, data };
  return {
    entries: `${entries} /Filter /FlateDecode`.trim(),
    data: await deflate(data),
  };
}

async function deflate(
  data: Uint8Array<ArrayBuffer>,
): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new CompressionStream("deflate");
  const writer = stream.writable.getWriter();
  const writing = writer.write(data).then(() => writer.close());
  const [output] = await Promise.all([
    new Response(stream.readable).arrayBuffer(),
    writing,
  ]);
  return new Uint8Array(output);
}

class PdfFile {
  private readonly chunks: Uint8Array[] = [];
  private readonly offsets = new Map<number, number>();
  private length = 0;
  private objectCount = 0;

  constructor() {
    this.write("%PDF-1.7\n");
    this.writeBytes(new Uint8Array(BINARY_MARKER));
  }

  allocate(): number {
    return ++this.objectCount;
  }

  writeObject(object: number, body: string): void {
    this.offsets.set(object, this.length);
    this.write(`${String(object)} 0 obj\n${body}\nendobj\n`);
  }

  writeStream(object: number, stream: PdfStream): void {
    this.offsets.set(object, this.length);
    const entries = `${stream.entries} /Length ${String(stream.data.length)}`;
    this.write(`${String(object)} 0 obj\n<< ${entries.trim()} >>\nstream\n`);
    this.writeBytes(stream.data);
    this.write("\nendstream\nendobj\n");
  }

  finish(root: number, info: number): Uint8Array {
    const xrefOffset = this.length;
    const size = this.objectCount + 1;
    const entries = ["0000000000 65535 f\r\n"];
    for (let object = 1; object < size; object++) {
      const offset = this.offsets.get(object);
      if (offset === undefined) {
        throw new Error(`PDF object ${String(object)} was never written.`);
      }
      entries.push(`${String(offset).padStart(10, "0")} 00000 n\r\n`);
    }
    const id = `<${Array.from(randomBytes(ID_BYTES), hex2).join("")}>`;
    this.write(
      `xref\n0 ${String(size)}\n${entries.join("")}` +
        `trailer\n<< /Size ${String(size)} /Root ${ref(root)} /Info ${ref(info)} /ID [${id} ${id}] >>\n` +
        `startxref\n${String(xrefOffset)}\n%%EOF\n`,
    );
    return concatenate(this.chunks, this.length);
  }

  private write(text: string): void {
    this.writeBytes(encoder.encode(text));
  }

  private writeBytes(bytes: Uint8Array): void {
    this.chunks.push(bytes);
    this.length += bytes.length;
  }
}

function randomBytes(count: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(count));
}

function concatenate(
  chunks: readonly Uint8Array[],
  length: number,
): Uint8Array {
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
