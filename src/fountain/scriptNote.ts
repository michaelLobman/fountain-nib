import { hasCheckedProperty, propertyKey } from "./noteProperties";
import type { Frontmatter, NoteDescriptor } from "./noteProperties";

const SCRIPT_PROPERTY = "fountain";

export function isScriptNote(note: NoteDescriptor): boolean {
  return hasCheckedProperty(note, SCRIPT_PROPERTY);
}

export function scriptPropertyKey(
  frontmatter: Frontmatter | undefined,
): string {
  return propertyKey(frontmatter, SCRIPT_PROPERTY);
}
