import { Plugin } from "obsidian";
import { registerFountainEditor } from "./obsidian/fountainEditor";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    registerFountainEditor(this);
  }
}
