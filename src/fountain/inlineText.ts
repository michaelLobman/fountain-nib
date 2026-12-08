import { INLINE_CODE, findUnderlineRanges } from "./emphasis";

export interface TextStyle {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
}

export interface StyledRun {
  readonly text: string;
  readonly style: TextStyle;
}

export const PLAIN: TextStyle = {
  bold: false,
  italic: false,
  underline: false,
};

const EMBED = /\s*!\[\[[^\]]*\]\]/g;
const IMAGE = /\s*!\[[^\]]*\]\([^)]*\)/g;
const WIKI_LINK = /\[\[([^\]|]*)(?:\|([^\]]*))?\]\]/g;
const MARKDOWN_LINK = /\[([^\]]*)\]\([^)]*\)/g;
const FOOTNOTE = /\[\^[^\]]+\]|\^\[[^\]]*\]/g;
const TAG = /(^|\s)#([\p{L}\p{N}_/-]+)/gu;
const STARTS_WITH_DIGIT = /^\d/;
const ESCAPE = /\\[!-/:-@[-`{-~]/g;
const TAB = /\t/g;
const MASK = "\0";
const CODE_MASK = "\u0001";

interface DelimitedSpan {
  readonly pattern: RegExp;
  readonly markerLength: number;
  readonly style: Partial<TextStyle>;
}

const DELIMITED_SPANS: readonly DelimitedSpan[] = [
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
  {
    pattern: /==(?=[^\s=])(.+?)(?<=[^\s=])==/g,
    markerLength: 2,
    style: {},
  },
  {
    pattern: /~~(?=[^\s~])(.+?)(?<=[^\s~])~~/g,
    markerLength: 2,
    style: {},
  },
];

interface CharacterStyles {
  readonly bold: boolean[];
  readonly italic: boolean[];
  readonly underline: boolean[];
  readonly hidden: boolean[];
}

export function toStyledRuns(markdown: string): StyledRun[] {
  const text = replaceOutsideCode(markdown, replaceObsidianSyntax).replace(
    TAB,
    "    ",
  );
  const styles = emptyStyles(text.length);
  let scan = maskEscapes(maskInlineCode(text, styles), styles);
  for (const span of DELIMITED_SPANS) {
    scan = applyDelimitedSpan(scan, span, styles);
  }
  applyUnderlines(scan, styles);
  return buildRuns(text, styles);
}

function replaceOutsideCode(
  text: string,
  replace: (prose: string) => string,
): string {
  let result = "";
  let proseStart = 0;
  for (const code of text.matchAll(INLINE_CODE)) {
    result += replace(text.slice(proseStart, code.index)) + code[0];
    proseStart = code.index + code[0].length;
  }
  return result + replace(text.slice(proseStart));
}

function replaceObsidianSyntax(text: string): string {
  return text
    .replace(EMBED, "")
    .replace(IMAGE, "")
    .replace(FOOTNOTE, "")
    .replace(TAG, (tag, _space, name: string) =>
      STARTS_WITH_DIGIT.test(name) ? tag : "",
    )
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

function maskInlineCode(text: string, styles: CharacterStyles): string {
  return text.replace(
    INLINE_CODE,
    (match, fence: string, code: string, offset: number) => {
      hide(styles, offset, offset + fence.length);
      hide(styles, offset + match.length - fence.length, offset + match.length);
      return (
        MASK.repeat(fence.length) +
        CODE_MASK.repeat(code.length) +
        MASK.repeat(fence.length)
      );
    },
  );
}

function maskEscapes(scan: string, styles: CharacterStyles): string {
  return scan.replace(ESCAPE, (escape, offset: number) => {
    styles.hidden[offset] = true;
    return MASK.repeat(escape.length);
  });
}

function applyDelimitedSpan(
  scan: string,
  span: DelimitedSpan,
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
