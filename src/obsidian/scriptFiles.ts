import { Notice } from "obsidian";
import type { App, TFile } from "obsidian";
import { isBeatsNote } from "../beats/beatsNote";
import { isScriptNote } from "../fountain/scriptNote";
import { NOTICE_DURATION_MS } from "./notices";
import type { NoteDescriptor } from "../fountain/noteProperties";

export function isScriptFile(app: App, file: TFile | null): boolean {
  return !!file && isScriptNote(noteOf(app, file));
}

export function isBeatsFile(app: App, file: TFile | null): boolean {
  return !!file && isBeatsNote(noteOf(app, file));
}

export function noteOf(app: App, file: TFile): NoteDescriptor {
  return {
    path: file.path,
    frontmatter: app.metadataCache.getFileCache(file)?.frontmatter,
  };
}

export async function checkNoteProperty(
  app: App,
  file: TFile,
  keyFor: (frontmatter: Record<string, unknown>) => string,
  becomes: string,
): Promise<boolean> {
  try {
    await app.fileManager.processFrontMatter(
      file,
      (frontmatter: Record<string, unknown>) => {
        frontmatter[keyFor(frontmatter)] = true;
      },
    );
    return true;
  } catch (error) {
    console.error(`Fountain Nib: couldn't make the note ${becomes}`, error);
    new Notice(
      `Couldn't make “${file.basename}” ${becomes}. Check its properties for errors.`,
      NOTICE_DURATION_MS.error,
    );
    return false;
  }
}
