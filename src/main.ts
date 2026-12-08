import { Plugin } from "obsidian";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerPdfExport } from "./obsidian/pdfExport";
import { registerScriptViewClass } from "./obsidian/scriptViews";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerEditorFont(this);
    registerFountainEditor(this);
    registerScriptViewClass(this);
    registerPdfExport(this);
  }
}
