export interface BoundingBox {
  readonly xMin: number;
  readonly yMin: number;
  readonly xMax: number;
  readonly yMax: number;
}

export interface TrueTypeFont {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly postScriptName: string;
  readonly unitsPerEm: number;
  readonly boundingBox: BoundingBox;
  readonly ascender: number;
  readonly descender: number;
  readonly capHeight: number;
  readonly weightClass: number;
  readonly italicAngle: number;
  readonly isFixedPitch: boolean;
  readonly glyphCount: number;
  glyphId(codePoint: number): number;
  advanceWidth(glyphId: number): number;
}

export class TrueTypeError extends Error {
  override name = "TrueTypeError";
}

const TRUETYPE_VERSION = 0x00010000;
const TRUETYPE_MAC_VERSION = 0x74727565;
const HEAD_MAGIC = 0x5f0f3cf5;
const POSTSCRIPT_NAME_ID = 6;
const MISSING_GLYPH = 0;
const LAST_BMP_CODE_POINT = 0xffff;
const UNICODE_CMAPS: readonly (readonly [number, number])[] = [
  [3, 1],
  [0, 3],
];
const REQUIRED_TABLES = [
  "head",
  "hhea",
  "hmtx",
  "maxp",
  "cmap",
  "OS/2",
  "post",
  "name",
] as const;

type TableTag = (typeof REQUIRED_TABLES)[number];
type TableOffsets = Readonly<Record<TableTag, number>>;

class FontReader {
  private readonly view: DataView;

  constructor(bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  uint8(offset: number): number {
    this.check(offset, 1);
    return this.view.getUint8(offset);
  }

  uint16(offset: number): number {
    this.check(offset, 2);
    return this.view.getUint16(offset);
  }

  int16(offset: number): number {
    this.check(offset, 2);
    return this.view.getInt16(offset);
  }

  uint32(offset: number): number {
    this.check(offset, 4);
    return this.view.getUint32(offset);
  }

  fixed(offset: number): number {
    this.check(offset, 4);
    return this.view.getInt32(offset) / 0x10000;
  }

  tag(offset: number): string {
    this.check(offset, 4);
    return String.fromCharCode(
      ...Array.from({ length: 4 }, (_, i) => this.view.getUint8(offset + i)),
    );
  }

  private check(offset: number, length: number): void {
    if (offset < 0 || offset + length > this.view.byteLength) {
      throw new TrueTypeError("The font file is truncated or malformed.");
    }
  }
}

export function parseTrueType(bytes: Uint8Array<ArrayBuffer>): TrueTypeFont {
  const reader = new FontReader(bytes);
  const tables = readTableDirectory(reader);
  const head = tables.head;
  if (reader.uint32(head + 12) !== HEAD_MAGIC) {
    throw new TrueTypeError("The font's head table is malformed.");
  }
  const os2 = tables["OS/2"];
  const ascender = reader.int16(os2 + 68);
  const glyphCount = reader.uint16(tables.maxp + 4);
  const lookUpGlyph = readUnicodeCmap(reader, tables.cmap);
  const advanceWidth = readAdvanceWidths(reader, tables, glyphCount);
  return {
    bytes,
    postScriptName: readPostScriptName(reader, tables.name),
    unitsPerEm: reader.uint16(head + 18),
    boundingBox: {
      xMin: reader.int16(head + 36),
      yMin: reader.int16(head + 38),
      xMax: reader.int16(head + 40),
      yMax: reader.int16(head + 42),
    },
    ascender,
    descender: reader.int16(os2 + 70),
    capHeight: reader.uint16(os2) >= 2 ? reader.int16(os2 + 88) : ascender,
    weightClass: reader.uint16(os2 + 4),
    italicAngle: reader.fixed(tables.post + 4),
    isFixedPitch: reader.uint32(tables.post + 12) !== 0,
    glyphCount,
    glyphId: (codePoint) => {
      const glyph = lookUpGlyph(codePoint);
      return glyph < glyphCount ? glyph : MISSING_GLYPH;
    },
    advanceWidth,
  };
}

function readTableDirectory(reader: FontReader): TableOffsets {
  const version = reader.uint32(0);
  if (version !== TRUETYPE_VERSION && version !== TRUETYPE_MAC_VERSION) {
    throw new TrueTypeError(
      "Only TrueType fonts are supported, not OpenType CFF or collections.",
    );
  }
  const tableCount = reader.uint16(4);
  const found = new Map<string, number>();
  for (let i = 0; i < tableCount; i++) {
    const record = 12 + i * 16;
    found.set(reader.tag(record), reader.uint32(record + 8));
  }
  const offsets: Partial<Record<TableTag, number>> = {};
  for (const tag of REQUIRED_TABLES) {
    const offset = found.get(tag);
    if (offset === undefined) {
      throw new TrueTypeError(`The font has no ${tag} table.`);
    }
    offsets[tag] = offset;
  }
  return offsets as TableOffsets;
}

function readAdvanceWidths(
  reader: FontReader,
  tables: TableOffsets,
  glyphCount: number,
): (glyphId: number) => number {
  const metricCount = reader.uint16(tables.hhea + 34);
  if (metricCount === 0 || metricCount > glyphCount) {
    throw new TrueTypeError("The font's horizontal metrics are malformed.");
  }
  const widths = Array.from({ length: metricCount }, (_, i) =>
    reader.uint16(tables.hmtx + i * 4),
  );
  const lastWidth = widths[metricCount - 1] ?? 0;
  return (glyphId) => widths[glyphId] ?? lastWidth;
}

function readUnicodeCmap(
  reader: FontReader,
  cmap: number,
): (codePoint: number) => number {
  const subtable = findUnicodeSubtable(reader, cmap);
  if (reader.uint16(subtable) !== 4) {
    throw new TrueTypeError(
      "Only format 4 character maps are supported in the font.",
    );
  }
  const segmentCount = reader.uint16(subtable + 6) / 2;
  const endCodes = subtable + 14;
  const startCodes = endCodes + segmentCount * 2 + 2;
  const deltas = startCodes + segmentCount * 2;
  const rangeOffsets = deltas + segmentCount * 2;
  const segments = Array.from({ length: segmentCount }, (_, i) => ({
    end: reader.uint16(endCodes + i * 2),
    start: reader.uint16(startCodes + i * 2),
    delta: reader.uint16(deltas + i * 2),
    rangeOffset: reader.uint16(rangeOffsets + i * 2),
    rangeOffsetPosition: rangeOffsets + i * 2,
  }));

  return (codePoint) => {
    if (codePoint < 0 || codePoint > LAST_BMP_CODE_POINT) return MISSING_GLYPH;
    const segment = segments[firstSegmentEndingAtOrAfter(segments, codePoint)];
    if (!segment || segment.start > codePoint) return MISSING_GLYPH;
    if (segment.rangeOffset === 0) {
      return (codePoint + segment.delta) & 0xffff;
    }
    const glyph = reader.uint16(
      segment.rangeOffsetPosition +
        segment.rangeOffset +
        (codePoint - segment.start) * 2,
    );
    return glyph === MISSING_GLYPH ? glyph : (glyph + segment.delta) & 0xffff;
  };
}

function findUnicodeSubtable(reader: FontReader, cmap: number): number {
  const subtableCount = reader.uint16(cmap + 2);
  const subtables = Array.from({ length: subtableCount }, (_, i) => {
    const record = cmap + 4 + i * 8;
    return {
      platform: reader.uint16(record),
      encoding: reader.uint16(record + 2),
      offset: cmap + reader.uint32(record + 4),
    };
  });
  for (const [platform, encoding] of UNICODE_CMAPS) {
    const match = subtables.find(
      (s) => s.platform === platform && s.encoding === encoding,
    );
    if (match) return match.offset;
  }
  throw new TrueTypeError("The font has no Unicode character map.");
}

function firstSegmentEndingAtOrAfter(
  segments: readonly { readonly end: number }[],
  codePoint: number,
): number {
  let low = 0;
  let high = segments.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if ((segments[middle]?.end ?? 0) < codePoint) low = middle + 1;
    else high = middle;
  }
  return low;
}

function readPostScriptName(reader: FontReader, name: number): string {
  const recordCount = reader.uint16(name + 2);
  const storage = name + reader.uint16(name + 4);
  for (let i = 0; i < recordCount; i++) {
    const record = name + 6 + i * 12;
    if (reader.uint16(record + 6) !== POSTSCRIPT_NAME_ID) continue;
    const platform = reader.uint16(record);
    const length = reader.uint16(record + 8);
    const start = storage + reader.uint16(record + 10);
    if (platform === 3) return readUtf16(reader, start, length);
    if (platform === 1) return readAscii(reader, start, length);
  }
  throw new TrueTypeError("The font has no PostScript name.");
}

function readUtf16(reader: FontReader, start: number, length: number): string {
  const units = Array.from({ length: length / 2 }, (_, i) =>
    reader.uint16(start + i * 2),
  );
  return String.fromCharCode(...units);
}

function readAscii(reader: FontReader, start: number, length: number): string {
  const bytes = Array.from({ length }, (_, i) => reader.uint8(start + i));
  return String.fromCharCode(...bytes);
}
