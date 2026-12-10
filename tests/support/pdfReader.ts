export interface PdfObject {
  readonly offset: number;
  readonly dictionary: string;
  readonly rawStream: Uint8Array | null;
  readonly stream: Uint8Array | null;
}

export interface ReadPdf {
  readonly text: string;
  readonly xrefOffset: number;
  readonly trailer: string;
  readonly objects: ReadonlyMap<number, PdfObject>;
}

export interface PlacedText {
  readonly x: number;
  readonly y: number;
  readonly fontName: string;
  readonly glyphs: readonly number[];
  readonly text: string;
}

export function binaryString(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return text;
}

export async function readPdf(bytes: Uint8Array): Promise<ReadPdf> {
  const text = binaryString(bytes);
  const xrefOffset = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)?.[1]);
  if (!text.startsWith("xref\n", xrefOffset)) {
    throw new Error("startxref does not point at the cross-reference table.");
  }
  const xref = text.slice(xrefOffset, text.indexOf("trailer", xrefOffset));
  const trailer = text.slice(text.indexOf("trailer", xrefOffset));
  const objects = new Map<number, PdfObject>();
  const entries = [...xref.matchAll(/(\d{10}) (\d{5}) ([nf])\r\n/g)];
  for (const [number, entry] of entries.entries()) {
    if (entry[3] !== "n") continue;
    const offset = Number(entry[1]);
    objects.set(number, await readObject(bytes, text, number, offset));
  }
  return { text, xrefOffset, trailer, objects };
}

async function readObject(
  bytes: Uint8Array,
  text: string,
  number: number,
  offset: number,
): Promise<PdfObject> {
  const header = `${String(number)} 0 obj\n`;
  if (!text.startsWith(header, offset)) {
    throw new Error(
      `Object ${String(number)} is not at offset ${String(offset)}.`,
    );
  }
  const start = offset + header.length;
  const end = text.indexOf("\nendobj\n", start);
  const body = text.slice(start, end);
  const streamStart = body.indexOf("\nstream\n");
  if (streamStart === -1) {
    return { offset, dictionary: body, rawStream: null, stream: null };
  }
  const dictionary = body.slice(0, streamStart);
  const length = Number(/\/Length (\d+)/.exec(dictionary)?.[1]);
  const dataStart = start + streamStart + "\nstream\n".length;
  const rawStream = bytes.slice(dataStart, dataStart + length);
  if (!text.startsWith("\nendstream", dataStart + length)) {
    throw new Error(`Object ${String(number)}'s /Length is wrong.`);
  }
  const stream = dictionary.includes("/Filter /FlateDecode")
    ? await inflate(rawStream)
    : rawStream;
  return { offset, dictionary, rawStream, stream };
}

async function inflate(data: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new DecompressionStream("deflate");
  const writer = stream.writable.getWriter();
  const writing = writer.write(data).then(() => writer.close());
  const [output] = await Promise.all([
    new Response(stream.readable).arrayBuffer(),
    writing,
  ]);
  return new Uint8Array(output);
}

export function reference(dictionary: string, key: string): number {
  const match = new RegExp(`/${key} (\\d+) 0 R`).exec(dictionary);
  if (!match) throw new Error(`No /${key} reference in ${dictionary}`);
  return Number(match[1]);
}

export function object(pdf: ReadPdf, number: number): PdfObject {
  const found = pdf.objects.get(number);
  if (!found) throw new Error(`No object ${String(number)}.`);
  return found;
}

export function objectsOfType(pdf: ReadPdf, type: string): PdfObject[] {
  const pattern = new RegExp(`/Type /${type}(?![A-Za-z])`);
  return [...pdf.objects.values()].filter((o) => pattern.test(o.dictionary));
}

export function infoString(pdf: ReadPdf, key: string): string | null {
  const info = object(pdf, reference(pdf.trailer, "Info")).dictionary;
  const hex = new RegExp(`/${key} <FEFF([0-9A-F]*)>`).exec(info);
  if (hex) return decodeUtf16Hex(hex[1] ?? "");
  const literal = new RegExp(`/${key} \\(((?:\\\\.|[^\\\\)])*)\\)`).exec(info);
  return literal ? (literal[1] ?? "").replace(/\\(.)/g, "$1") : null;
}

export function pageObjects(pdf: ReadPdf): PdfObject[] {
  const tree = object(
    pdf,
    reference(object(pdf, rootOf(pdf)).dictionary, "Pages"),
  );
  const kids = /\/Kids \[([^\]]*)\]/.exec(tree.dictionary)?.[1] ?? "";
  return [...kids.matchAll(/(\d+) 0 R/g)].map((m) => object(pdf, Number(m[1])));
}

function rootOf(pdf: ReadPdf): number {
  return reference(pdf.trailer, "Root");
}

export function pageTexts(pdf: ReadPdf, page: PdfObject): PlacedText[] {
  const resources = object(pdf, reference(page.dictionary, "Resources"));
  const operations = pageContent(pdf, page);
  const pattern =
    /BT \/(\w+) [\d.]+ Tf ([\d.-]+) ([\d.-]+) Td <([0-9A-F]*)> Tj ET/g;
  return [...operations.matchAll(pattern)].map((match) => {
    const fontName = match[1] ?? "";
    const font = object(pdf, reference(resources.dictionary, fontName));
    const toUnicode = unicodeMap(
      object(pdf, reference(font.dictionary, "ToUnicode")),
    );
    const glyphs = (match[4]?.match(/.{4}/g) ?? []).map((g) => parseInt(g, 16));
    return {
      x: Number(match[2]),
      y: Number(match[3]),
      fontName,
      glyphs,
      text: glyphs.map((g) => toUnicode.get(g) ?? "�").join(""),
    };
  });
}

export function pageText(pdf: ReadPdf, page: PdfObject): string {
  return pageTexts(pdf, page)
    .map((placed) => placed.text)
    .join("\n");
}

function unicodeMap(cmap: PdfObject): Map<number, string> {
  const text = binaryString(cmap.stream ?? new Uint8Array());
  const map = new Map<number, string>();
  for (const [, block] of text.matchAll(/beginbfchar\n([^]*?)\nendbfchar/g)) {
    for (const [, glyph, unicode] of (block ?? "").matchAll(
      /<([0-9A-F]{4})> <([0-9A-F]+)>/g,
    )) {
      map.set(parseInt(glyph ?? "", 16), decodeUtf16Hex(unicode ?? ""));
    }
  }
  return map;
}

function decodeUtf16Hex(hex: string): string {
  const units = (hex.match(/.{4}/g) ?? []).map((unit) => parseInt(unit, 16));
  return String.fromCharCode(...units);
}

export function pageAt(pdf: ReadPdf, index: number): PdfObject {
  const page = pageObjects(pdf)[index];
  if (!page) throw new Error(`No page ${String(index + 1)}.`);
  return page;
}

export function pageContent(pdf: ReadPdf, page: PdfObject): string {
  const content = object(pdf, reference(page.dictionary, "Contents"));
  return binaryString(content.stream ?? new Uint8Array());
}
