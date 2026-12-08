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
    note.frontmatter?.[SCRIPT_PROPERTY] === true
  );
}
