import { Notice } from "obsidian";
import type { Editor, Plugin } from "obsidian";
import { capitalizeScript } from "../fountain/capitals";
import type {
  CapitalizedElement,
  LineCapitalization,
} from "../fountain/capitals";
import { isScriptFile } from "./scriptFiles";

const RESULT_DURATION_MS = 10_000;

const ELEMENT_NAMES: Readonly<
  Record<CapitalizedElement, readonly [string, string]>
> = {
  sceneHeading: ["scene heading", "scene headings"],
  transition: ["transition", "transitions"],
  character: ["character name", "character names"],
};

export function registerCapitalizeCommand(plugin: Plugin): void {
  const { app } = plugin;
  plugin.addCommand({
    id: "capitalize-script",
    name: "Capitalize scene headings, transitions, and character names",
    editorCheckCallback: (checking, editor, context) => {
      if (!context.file || !isScriptFile(app, context.file)) return false;
      if (!checking) capitalizeEditor(editor);
      return true;
    },
  });
}

function capitalizeEditor(editor: Editor): void {
  const lines = Array.from({ length: editor.lineCount() }, (_, line) =>
    editor.getLine(line),
  );
  const capitalizations = capitalizeScript(lines);
  if (capitalizations.length > 0) {
    editor.transaction({
      changes: capitalizations.map(({ index, text }) => ({
        from: { line: index, ch: 0 },
        to: { line: index, ch: lines[index]?.length ?? 0 },
        text,
      })),
    });
  }
  new Notice(resultMessage(capitalizations), RESULT_DURATION_MS);
}

function resultMessage(capitalizations: readonly LineCapitalization[]): string {
  if (capitalizations.length === 0) {
    return "Scene headings, transitions, and character names are already in capitals.";
  }
  return [
    `Capitalized ${countedList(capitalizations)}.`,
    "Written in capitals, the script reads correctly in other Fountain apps and as plain text.",
    "Undo to revert.",
  ].join(" ");
}

function countedList(capitalizations: readonly LineCapitalization[]): string {
  return Object.entries(ELEMENT_NAMES)
    .map(([element, [singular, plural]]) => {
      const count = capitalizations.filter(
        (capitalization) => capitalization.element === element,
      ).length;
      return count === 0
        ? null
        : `${String(count)} ${count === 1 ? singular : plural}`;
    })
    .filter((part) => part !== null)
    .join(", ");
}
