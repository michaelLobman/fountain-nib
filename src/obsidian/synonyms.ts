import { Menu, Notice, requestUrl } from "obsidian";
import type { Editor, EditorPosition, MenuPositionDef, Plugin } from "obsidian";
import { createSynonymLookup } from "../synonyms/lookup";
import type { SynonymLookup } from "../synonyms/lookup";
import { matchCase } from "../synonyms/matchCase";
import type { MenuSection } from "../synonyms/sections";
import { findTarget } from "../synonyms/target";
import type { LookupTarget } from "../synonyms/target";
import type { OpenEditors } from "./openEditors";
import { isScriptFile } from "./scriptFiles";

const SLOW_LOOKUP_MS = 300;

const MESSAGES = {
  noWord: "Put the cursor on a word to look up.",
  tooManyWords: "Select one word, or a phrase of up to four words.",
  failed: "Couldn't reach Datamuse. Check your connection.",
  changed: "The text changed. Run Show synonyms again.",
  lookingUp: (text: string) => `Looking up “${text}”…`,
  none: (text: string) => `No synonyms for “${text}”.`,
};

interface EditorTarget extends LookupTarget {
  readonly line: number;
}

export function registerSynonyms(
  plugin: Plugin,
  openEditors: OpenEditors,
): void {
  const { app } = plugin;
  const lookup = createSynonymLookup(fetchJson);

  plugin.addCommand({
    id: "show-synonyms",
    name: "Show synonyms",
    editorCheckCallback: (checking, editor, context) => {
      if (!isScriptFile(app, context.file)) return false;
      if (!checking) {
        void showSynonyms(editor, lookup, (position) =>
          menuPlacement(openEditors, editor, position),
        );
      }
      return true;
    },
  });
}

async function fetchJson(url: string): Promise<unknown> {
  const response = await requestUrl({ url, throw: true });
  return response.json as unknown;
}

async function showSynonyms(
  editor: Editor,
  lookup: SynonymLookup,
  placeMenu: (position: EditorPosition) => MenuPlacement,
): Promise<void> {
  const target = editorTarget(editor);
  if (typeof target === "string") {
    new Notice(target);
    return;
  }
  const sections = await lookupWithProgress(lookup, target.text);
  if (!sections) return;
  if (sections.length === 0) {
    new Notice(MESSAGES.none(target.text));
    return;
  }
  if (!stillThere(editor, target)) return;
  const { position, doc } = placeMenu({ line: target.line, ch: target.from });
  buildMenu(sections, (word) => {
    replaceTarget(editor, target, word);
  }).showAtPosition(position, doc);
}

function editorTarget(editor: Editor): EditorTarget | string {
  const from = editor.getCursor("from");
  const to = editor.getCursor("to");
  if (from.line !== to.line) return MESSAGES.tooManyWords;
  const result = findTarget(editor.getLine(from.line), from.ch, to.ch);
  return result.ok
    ? { ...result.target, line: from.line }
    : MESSAGES[result.reason];
}

async function lookupWithProgress(
  lookup: SynonymLookup,
  text: string,
): Promise<MenuSection[] | null> {
  const progress = delayedNotice(MESSAGES.lookingUp(text), SLOW_LOOKUP_MS);
  try {
    return await lookup(text);
  } catch (error) {
    console.error("Fountain Nib: synonym lookup failed", error);
    new Notice(MESSAGES.failed);
    return null;
  } finally {
    progress.cancel();
  }
}

function delayedNotice(message: string, delayMs: number): { cancel(): void } {
  let notice: Notice | null = null;
  const timer = setTimeout(() => {
    notice = new Notice(message, 0);
  }, delayMs);
  return {
    cancel: () => {
      clearTimeout(timer);
      notice?.hide();
    },
  };
}

function buildMenu(
  sections: readonly MenuSection[],
  choose: (word: string) => void,
): Menu {
  const menu = new Menu();
  menu.setUseNativeMenu(false);
  sections.forEach((section, index) => {
    if (index > 0) menu.addSeparator();
    menu.addItem((item) => item.setTitle(section.label).setIsLabel(true));
    for (const word of section.words) {
      menu.addItem((item) =>
        item.setTitle(word).onClick(() => {
          choose(word);
        }),
      );
    }
  });
  return menu;
}

function stillThere(editor: Editor, target: EditorTarget): boolean {
  const { from, to } = editorRange(target);
  if (
    target.line < editor.lineCount() &&
    editor.getRange(from, to) === target.text
  ) {
    return true;
  }
  new Notice(MESSAGES.changed);
  return false;
}

function replaceTarget(
  editor: Editor,
  target: EditorTarget,
  word: string,
): void {
  if (!stillThere(editor, target)) return;
  const { from, to } = editorRange(target);
  const replacement = matchCase(target.text, word);
  editor.transaction({
    changes: [{ from, to, text: replacement }],
    selection: {
      from: { line: target.line, ch: target.from + replacement.length },
    },
  });
  editor.focus();
}

function editorRange(target: EditorTarget): {
  from: EditorPosition;
  to: EditorPosition;
} {
  return {
    from: { line: target.line, ch: target.from },
    to: { line: target.line, ch: target.to },
  };
}

interface MenuPlacement {
  readonly position: MenuPositionDef;
  readonly doc: Document;
}

function menuPlacement(
  openEditors: OpenEditors,
  editor: Editor,
  position: EditorPosition,
): MenuPlacement {
  const view = openEditors.viewFor(editor);
  const coords = view?.coordsAtPos(editor.posToOffset(position));
  if (view && coords) {
    return {
      position: { x: coords.left, y: coords.bottom },
      doc: view.dom.ownerDocument,
    };
  }
  return {
    position: {
      x: activeWindow.innerWidth / 2,
      y: activeWindow.innerHeight / 3,
    },
    doc: activeDocument,
  };
}
