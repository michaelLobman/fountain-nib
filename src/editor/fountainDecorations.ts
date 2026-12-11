import { StateEffect, StateField } from "@codemirror/state";
import type {
  EditorState,
  Extension,
  Line,
  Range,
  Text,
  Transaction,
} from "@codemirror/state";
import { Decoration, EditorView, ViewPlugin } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyScript, isAwaitingDialogue } from "../fountain/classify";
import type { ClassifiedLine, ClassifiedScript } from "../fountain/classify";
import { reclassify } from "../fountain/reclassify";
import type { LineChange, LineSource } from "../fountain/reclassify";
import { pendingCapitals } from "../fountain/capitals";
import { findUnderlineRanges } from "../fountain/emphasis";
import { lineClasses } from "../fountain/lineClasses";
import { capitalizeOnEnter } from "./capitalizeOnEnter";

export const recheckScriptNote = StateEffect.define();

const LINE_DECORATIONS = new Map<string, Decoration>();

function lineDecoration(line: ClassifiedLine): Decoration | null {
  const classes = lineClasses(line.kind);
  if (classes.length === 0) return null;
  const className = classes.join(" ");
  let decoration = LINE_DECORATIONS.get(className);
  if (!decoration) {
    decoration = Decoration.line({ class: className });
    LINE_DECORATIONS.set(className, decoration);
  }
  return decoration;
}

const AWAITED_DIALOGUE: ClassifiedLine = {
  kind: "dialogue",
  text: "",
  printText: "",
  unprinted: [],
};

const UNDERLINE_DECORATION = Decoration.mark({ class: "fn-underline" });
const UNPRINTED_DECORATION = Decoration.mark({ class: "fn-unprinted" });
const PENDING_CAPITALS_DECORATION = Decoration.mark({
  class: "fn-pending-capitals",
});

const SCRIPT_EDITOR_ATTRIBUTES = { class: "fn-script" };

interface ScriptStyling {
  readonly isScript: boolean;
  readonly decorations: DecorationSet;
  readonly script: ClassifiedScript | null;
}

interface ScriptEditorState extends ScriptStyling {
  readonly cursorLine: DecorationSet;
}

const NOT_A_SCRIPT: ScriptStyling = {
  isScript: false,
  decorations: Decoration.none,
  script: null,
};

export function fountainEditorExtension(
  isScriptNote: (state: EditorState) => boolean,
  onScriptEditor: (view: EditorView) => void = () => undefined,
): Extension {
  const scriptField = StateField.define<ScriptEditorState>({
    create: (state) =>
      withCursorLine(
        state,
        isScriptNote(state) ? classifiedState(state.doc) : NOT_A_SCRIPT,
      ),
    update: (value, transaction) => {
      const styling = updatedStyling(value, transaction, isScriptNote);
      if (styling === value && !transaction.selection) return value;
      return withCursorLine(transaction.state, styling);
    },
    provide: (field) => [
      EditorView.decorations.from(field, (value) => value.decorations),
      EditorView.decorations.from(field, (value) => value.cursorLine),
      EditorView.editorAttributes.from(field, (value) =>
        value.isScript ? SCRIPT_EDITOR_ATTRIBUTES : {},
      ),
    ],
  });
  const reportScriptEditor = (view: EditorView): void => {
    if (view.state.field(scriptField).isScript) onScriptEditor(view);
  };
  return [
    scriptField,
    ViewPlugin.define((view) => {
      reportScriptEditor(view);
      return {
        update: (update) => {
          reportScriptEditor(update.view);
        },
      };
    }),
    capitalizeOnEnter(
      (state) => state.field(scriptField, false)?.script ?? null,
    ),
  ];
}

function updatedStyling(
  value: ScriptStyling,
  transaction: Transaction,
  isScriptNote: (state: EditorState) => boolean,
): ScriptStyling {
  if (transaction.docChanged) {
    if (!isScriptNote(transaction.state)) return NOT_A_SCRIPT;
    return value.script
      ? editedState(value, value.script, transaction)
      : classifiedState(transaction.state.doc);
  }
  if (!transaction.effects.some((effect) => effect.is(recheckScriptNote))) {
    return value;
  }
  const isScript = isScriptNote(transaction.state);
  if (isScript === value.isScript) return value;
  return isScript ? classifiedState(transaction.state.doc) : NOT_A_SCRIPT;
}

function withCursorLine(
  state: EditorState,
  styling: ScriptStyling,
): ScriptEditorState {
  const cursor = state.selection.main;
  if (!styling.script || !cursor.empty) {
    return { ...styling, cursorLine: Decoration.none };
  }
  const line = state.doc.lineAt(cursor.head);
  return {
    ...styling,
    cursorLine: Decoration.set(
      [
        ...awaitedDialogue(state, styling.script, line),
        ...capitalsWhileTyping(styling.script, line),
      ],
      true,
    ),
  };
}

function awaitedDialogue(
  state: EditorState,
  script: ClassifiedScript,
  line: Line,
): Range<Decoration>[] {
  const index = line.number - 1;
  const name = script.lines[index - 1];
  if (!name || !isAwaitingDialogue(script, index)) return [];
  const nameDecoration = lineDecoration({ ...name, kind: "character" });
  const dialogueDecoration = lineDecoration(AWAITED_DIALOGUE);
  if (!nameDecoration || !dialogueDecoration) return [];
  return [
    nameDecoration.range(state.doc.line(index).from),
    dialogueDecoration.range(line.from),
  ];
}

function capitalsWhileTyping(
  script: ClassifiedScript,
  line: Line,
): Range<Decoration>[] {
  const classified = script.lines[line.number - 1];
  if (!classified) return [];
  return pendingCapitals(classified, line.text).map(({ from, to }) =>
    PENDING_CAPITALS_DECORATION.range(line.from + from, line.from + to),
  );
}

function classifiedState(doc: Text): ScriptStyling {
  const script = classifyScript([...doc.iterLines()]);
  return {
    isScript: true,
    decorations: Decoration.set(
      decorationRanges(doc, script.lines, 0, doc.lines - 1),
      true,
    ),
    script,
  };
}

function editedState(
  value: ScriptStyling,
  script: ClassifiedScript,
  transaction: Transaction,
): ScriptStyling {
  const { doc } = transaction.state;
  const result = reclassify(script, lineSource(doc), changedLines(transaction));
  return {
    isScript: true,
    decorations: value.decorations.map(transaction.changes).update({
      filterFrom: doc.line(result.from + 1).from,
      filterTo: doc.line(result.to + 1).to,
      filter: () => false,
      add: decorationRanges(doc, result.script.lines, result.from, result.to),
      sort: true,
    }),
    script: result.script,
  };
}

function lineSource(doc: Text): LineSource {
  return {
    lineCount: doc.lines,
    line: (index) => doc.line(index + 1).text,
  };
}

function changedLines(transaction: Transaction): LineChange {
  const oldDoc = transaction.startState.doc;
  const newDoc = transaction.state.doc;
  let from = Infinity;
  let newTo = -1;
  transaction.changes.iterChangedRanges((fromA, _toA, _fromB, toB) => {
    from = Math.min(from, oldDoc.lineAt(fromA).number - 1);
    newTo = Math.max(newTo, newDoc.lineAt(toB).number - 1);
  });
  return { from, newTo };
}

function decorationRanges(
  doc: Text,
  lines: readonly ClassifiedLine[],
  from: number,
  to: number,
): Range<Decoration>[] {
  const ranges: Range<Decoration>[] = [];
  for (let index = from; index <= to; index++) {
    const line = lines[index];
    if (!line) continue;
    const start = doc.line(index + 1).from;
    const decoration = lineDecoration(line);
    if (decoration) ranges.push(decoration.range(start));
    for (const range of findUnderlineRanges(line.text)) {
      ranges.push(
        UNDERLINE_DECORATION.range(start + range.from, start + range.to),
      );
    }
    for (const range of line.unprinted) {
      ranges.push(
        UNPRINTED_DECORATION.range(start + range.from, start + range.to),
      );
    }
  }
  return ranges;
}
