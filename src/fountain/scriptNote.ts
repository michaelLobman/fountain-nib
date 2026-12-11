const MARKDOWN_EXTENSION = ".md";
const SCRIPT_PROPERTY = "fountain";

export type Frontmatter = Readonly<Record<string, unknown>>;

export interface NoteDescriptor {
  readonly path: string;
  readonly frontmatter?: Frontmatter | undefined;
}

export function isScriptNote(note: NoteDescriptor): boolean {
  return (
    note.path.toLowerCase().endsWith(MARKDOWN_EXTENSION) &&
    note.frontmatter?.[scriptPropertyKey(note.frontmatter)] === true
  );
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
