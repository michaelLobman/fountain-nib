import { Plugin } from "obsidian";
import { registerCapitalizeCommand } from "./obsidian/capitalizeCommand";
import { registerEditorFont } from "./obsidian/editorFont";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerPdfExport } from "./obsidian/pdfExport";
import { registerReadingView } from "./obsidian/readingView";
import { registerScriptViewClass } from "./obsidian/scriptViews";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerEditorFont(this);
    registerFountainEditor(this);
    registerScriptViewClass(this);
    registerReadingView(this);
    registerPdfExport(this);
    registerCapitalizeCommand(this);
  }
}
