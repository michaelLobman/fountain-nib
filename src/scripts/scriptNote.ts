/**
 * Decides whether a note is a script note (see docs/DESIGN.md#script-notes).
 * Pure: takes a vault path and parsed frontmatter, knows nothing of Obsidian.
 */

/** Folder names that mark their contents as scripts, lowercased. */
const SCRIPT_FOLDER_NAMES: ReadonlySet<string> = new Set([
  "screenplay",
  "screenplays",
  "script",
  "scripts",
]);

const MARKDOWN_EXTENSION = ".md";

export type Frontmatter = Readonly<Record<string, unknown>>;

export interface NoteDescriptor {
  /** Vault-relative path with `/` separators, e.g. `Projects/Scripts/a.md`. */
  readonly path: string;
  /** Parsed frontmatter, or undefined when the note has none (or it isn't parsed yet). */
  readonly frontmatter?: Frontmatter | undefined;
}

export function isScriptNote(note: NoteDescriptor): boolean {
  return (
    isMarkdownPath(note.path) &&
    isInScriptFolder(note.path) &&
    !isFountainDisabled(note.frontmatter)
  );
}

export function isMarkdownPath(path: string): boolean {
  return path.toLowerCase().endsWith(MARKDOWN_EXTENSION);
}

/** True when any folder above the note, at any depth, has a script folder name. */
export function isInScriptFolder(path: string): boolean {
  const folders = path.split("/").slice(0, -1);
  return folders.some((folder) =>
    SCRIPT_FOLDER_NAMES.has(folder.toLowerCase()),
  );
}

/** True only for an explicit boolean `fountain: false`. */
export function isFountainDisabled(
  frontmatter: Frontmatter | undefined,
): boolean {
  return frontmatter?.fountain === false;
}
