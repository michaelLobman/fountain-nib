import { Plugin } from "obsidian";
import { registerFountainEditor } from "./obsidian/fountainEditor";
import { registerPdfExport } from "./obsidian/pdfExport";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerFountainEditor(this);
    registerPdfExport(this);
  }
}
