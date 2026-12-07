const SCRIPT_FOLDER_NAMES: ReadonlySet<string> = new Set([
  "screenplay",
  "screenplays",
  "script",
  "scripts",
]);

const MARKDOWN_EXTENSION = ".md";

export type Frontmatter = Readonly<Record<string, unknown>>;

export interface NoteDescriptor {
  readonly path: string;
  readonly frontmatter?: Frontmatter | undefined;
}

export function isScriptNote(note: NoteDescriptor): boolean {
  return (
    isMarkdownPath(note.path) &&
    isInScriptFolder(note.path) &&
    !isFountainDisabled(note.frontmatter)
  );
}

function isMarkdownPath(path: string): boolean {
  return path.toLowerCase().endsWith(MARKDOWN_EXTENSION);
}

export function isInScriptFolder(path: string): boolean {
  const folders = path.split("/").slice(0, -1);
  return folders.some((folder) =>
    SCRIPT_FOLDER_NAMES.has(folder.toLowerCase()),
  );
}

export function isFountainDisabled(
  frontmatter: Frontmatter | undefined,
): boolean {
  return frontmatter?.fountain === false;
}
