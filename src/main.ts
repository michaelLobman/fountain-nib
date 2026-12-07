import { Plugin } from "obsidian";
import { registerFountainEditor } from "./obsidian/scriptNotes";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerFountainEditor(this);
  }
}
