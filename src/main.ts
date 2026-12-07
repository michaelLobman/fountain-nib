import { Plugin } from "obsidian";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerPdfExport } from "./obsidian/pdfExport";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerEditorFont(this);
    registerFountainEditor(this);
    registerPdfExport(this);
  }
}
