const MARKDOWN_EXTENSION = ".md";
const SCRIPT_PROPERTY = "fountain";

export type Frontmatter = Readonly<Record<string, unknown>>;

export interface NoteDescriptor {
  readonly path: string;
  readonly frontmatter?: Frontmatter | undefined;
}

export function isScriptNote(note: NoteDescriptor): boolean {
  return (
    isMarkdownPath(note.path) &&
    note.frontmatter?.[scriptPropertyKey(note.frontmatter)] === true
  );
}

export function isMarkdownPath(path: string): boolean {
  return path.toLowerCase().endsWith(MARKDOWN_EXTENSION);
}

export function scriptPropertyKey(
  frontmatter: Frontmatter | undefined,
): string {
  const keys = Object.keys(frontmatter ?? {});
  return (
    keys.find((key) => key === SCRIPT_PROPERTY) ??
    keys.find((key) => key.trim().toLowerCase() === SCRIPT_PROPERTY) ??
    SCRIPT_PROPERTY
  );
}
