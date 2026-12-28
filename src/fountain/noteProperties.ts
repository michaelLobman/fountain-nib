const MARKDOWN_EXTENSION = ".md";

export type Frontmatter = Readonly<Record<string, unknown>>;

export interface NoteDescriptor {
  readonly path: string;
  readonly frontmatter?: Frontmatter | undefined;
}

export function isMarkdownPath(path: string): boolean {
  return path.toLowerCase().endsWith(MARKDOWN_EXTENSION);
}

export function hasCheckedProperty(
  note: NoteDescriptor,
  property: string,
): boolean {
  return (
    isMarkdownPath(note.path) &&
    note.frontmatter?.[propertyKey(note.frontmatter, property)] === true
  );
}

export function propertyKey(
  frontmatter: Frontmatter | undefined,
  property: string,
): string {
  const wanted = property.toLowerCase();
  const keys = Object.keys(frontmatter ?? {});
  return (
    keys.find((key) => key === property) ??
    keys.find((key) => key.trim().toLowerCase() === wanted) ??
    property
  );
}
