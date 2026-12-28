import {
  hasCheckedProperty,
  isMarkdownPath,
  propertyKey,
} from "../fountain/noteProperties";
import type { Frontmatter, NoteDescriptor } from "../fountain/noteProperties";
import { isScriptNote } from "../fountain/scriptNote";

const BEATS_PROPERTY = "beats";

export function isBeatsNote(note: NoteDescriptor): boolean {
  return hasCheckedProperty(note, BEATS_PROPERTY) && !isScriptNote(note);
}

export function canBecomeBeatsNote(note: NoteDescriptor): boolean {
  return isMarkdownPath(note.path) && !isScriptNote(note) && !isBeatsNote(note);
}

export function beatsPropertyKey(frontmatter: Frontmatter | undefined): string {
  return propertyKey(frontmatter, BEATS_PROPERTY);
}
