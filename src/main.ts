import { Plugin } from "obsidian";
import { fountainDecorations } from "./editor/fountainDecorations";

export default class FountainNibPlugin extends Plugin {
  override onload(): void {
    // TODO(build step 2): limit this to script notes (see docs/DESIGN.md#script-notes).
    this.registerEditorExtension(fountainDecorations);
  }
}
