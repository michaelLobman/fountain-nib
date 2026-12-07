import { findUnderlineRanges } from "../fountain/emphasis";
import type { StyledRun, TextStyle } from "./styledText";

const EMBED = /\s*!\[\[[^\]]*\]\]/g;
const IMAGE = /\s*!\[[^\]]*\]\([^)]*\)/g;
const WIKI_LINK = /\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g;
const MARKDOWN_LINK = /\[([^\]]*)\]\([^)]*\)/g;
const ESCAPE = /\\[!-/:-@[-`{-~]/g;
const TAB = /\t/g;
const MASK = "\0";

const ASTERISK_SPANS: readonly {
  readonly pattern: RegExp;
  readonly markerLength: number;
  readonly style: Partial<TextStyle>;
}[] = [
  {
    pattern: /\*\*\*(?=[^\s*])(.+?)(?<=[^\s*])\*\*\*/g,
    markerLength: 3,
    style: { bold: true, italic: true },
  },
  {
    pattern: /\*\*(?=[^\s*])(.+?)(?<=[^\s*])\*\*/g,
    markerLength: 2,
    style: { bold: true },
  },
  {
    pattern: /\*(?=[^\s*])(.+?)(?<=[^\s*])\*/g,
    markerLength: 1,
    style: { italic: true },
  },
];

interface CharacterStyles {
  readonly bold: boolean[];
  readonly italic: boolean[];
  readonly underline: boolean[];
  readonly hidden: boolean[];
}

export function toStyledRuns(markdown: string): StyledRun[] {
  const text = replaceLinksAndEmbeds(markdown).replace(TAB, "    ");
  const styles = emptyStyles(text.length);
  let scan = maskEscapes(text, styles);
  for (const span of ASTERISK_SPANS) {
    scan = applyAsteriskSpans(scan, span, styles);
  }
  applyUnderlines(scan, styles);
  return buildRuns(text, styles);
}

export function replaceLinksAndEmbeds(text: string): string {
  return text
    .replace(EMBED, "")
    .replace(IMAGE, "")
    .replace(WIKI_LINK, (_link, target: string, alias?: string) =>
      (alias ?? target).trim(),
    )
    .replace(MARKDOWN_LINK, "$1");
}

function emptyStyles(length: number): CharacterStyles {
  const flags = (): boolean[] => new Array<boolean>(length).fill(false);
  return {
    bold: flags(),
    italic: flags(),
    underline: flags(),
    hidden: flags(),
  };
}

function maskEscapes(text: string, styles: CharacterStyles): string {
  return text.replace(ESCAPE, (escape, offset: number) => {
    styles.hidden[offset] = true;
    return MASK.repeat(escape.length);
  });
}

function applyAsteriskSpans(
  scan: string,
  span: (typeof ASTERISK_SPANS)[number],
  styles: CharacterStyles,
): string {
  return scan.replace(span.pattern, (match, inner: string, offset: number) => {
    const innerStart = offset + span.markerLength;
    const innerEnd = innerStart + inner.length;
    hide(styles, offset, innerStart);
    hide(styles, innerEnd, offset + match.length);
    if (span.style.bold) mark(styles.bold, innerStart, innerEnd);
    if (span.style.italic) mark(styles.italic, innerStart, innerEnd);
    return (
      MASK.repeat(span.markerLength) + inner + MASK.repeat(span.markerLength)
    );
  });
}

function applyUnderlines(scan: string, styles: CharacterStyles): void {
  for (const { from, to } of findUnderlineRanges(scan)) {
    hide(styles, from, from + 1);
    hide(styles, to - 1, to);
    mark(styles.underline, from + 1, to - 1);
  }
}

function hide(styles: CharacterStyles, from: number, to: number): void {
  mark(styles.hidden, from, to);
}

function mark(flags: boolean[], from: number, to: number): void {
  flags.fill(true, from, to);
}

function buildRuns(text: string, styles: CharacterStyles): StyledRun[] {
  const runs: StyledRun[] = [];
  for (let i = 0; i < text.length; i++) {
    if (styles.hidden[i]) continue;
    const style: TextStyle = {
      bold: styles.bold[i] ?? false,
      italic: styles.italic[i] ?? false,
      underline: styles.underline[i] ?? false,
    };
    const last = runs.at(-1);
    if (last && sameStyle(last.style, style)) {
      runs[runs.length - 1] = { text: last.text + text.charAt(i), style };
    } else {
      runs.push({ text: text.charAt(i), style });
    }
  }
  return runs;
}

function sameStyle(a: TextStyle, b: TextStyle): boolean {
  return (
    a.bold === b.bold && a.italic === b.italic && a.underline === b.underline
  );
}
