import { Plugin } from "obsidian";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerOpenEditors } from "./obsidian/openEditors";
import { registerPdfExport } from "./obsidian/pdfExport";
import { registerReadingView } from "./obsidian/readingView";
import { registerScriptViewClass } from "./obsidian/scriptViews";
import { registerSynonyms } from "./obsidian/synonyms";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    const openEditors = registerOpenEditors(this);
    registerEditorFont(this);
    registerFountainEditor(this, openEditors);
    registerScriptViewClass(this);
    registerReadingView(this);
    registerPdfExport(this);
    registerSynonyms(this, openEditors);
  }
}
