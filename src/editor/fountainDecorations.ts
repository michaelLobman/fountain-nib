import { StateEffect, StateField } from "@codemirror/state";
import type {
  EditorState,
  Extension,
  Range,
  Text,
  Transaction,
} from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyScript, isAwaitingDialogue } from "../fountain/classify";
import type { ClassifiedLine, ClassifiedScript } from "../fountain/classify";
import { reclassify } from "../fountain/reclassify";
import type { LineChange, LineSource } from "../fountain/reclassify";
import { findUnderlineRanges } from "../fountain/emphasis";
import { lineClasses } from "../fountain/lineClasses";

export const recheckScriptNote = StateEffect.define();

const LINE_DECORATIONS = new Map<string, Decoration>();

function lineDecoration(line: ClassifiedLine): Decoration | null {
  const classes = lineClasses(line);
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
};

const UNDERLINE_DECORATION = Decoration.mark({ class: "fn-underline" });

const SCRIPT_EDITOR_ATTRIBUTES = { class: "fn-script" };

interface ScriptEditorState {
  readonly isScript: boolean;
  readonly decorations: DecorationSet;
  readonly script: ClassifiedScript | null;
}

const NOT_A_SCRIPT: ScriptEditorState = {
  isScript: false,
  decorations: Decoration.none,
  script: null,
};

export function fountainEditorExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  const script = scriptField(isScriptNote);
  return [script, awaitedDialogueField(script)];
}

function scriptField(
  isScriptNote: (state: EditorState) => boolean,
): StateField<ScriptEditorState> {
  return StateField.define<ScriptEditorState>({
    create: (state) =>
      isScriptNote(state) ? classifiedState(state.doc) : NOT_A_SCRIPT,
    update: (value, transaction) => {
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
    },
    provide: (field) => [
      EditorView.decorations.from(field, (value) => value.decorations),
      EditorView.editorAttributes.from(field, (value) =>
        value.isScript ? SCRIPT_EDITOR_ATTRIBUTES : {},
      ),
    ],
  });
}

function awaitedDialogueField(
  script: StateField<ScriptEditorState>,
): StateField<DecorationSet> {
  return StateField.define<DecorationSet>({
    create: (state) => awaitedDialogue(state, state.field(script)),
    update: (value, transaction) =>
      transaction.docChanged ||
      transaction.selection ||
      transaction.startState.field(script, false) !==
        transaction.state.field(script)
        ? awaitedDialogue(transaction.state, transaction.state.field(script))
        : value,
    provide: (field) => EditorView.decorations.from(field),
  });
}

function awaitedDialogue(
  state: EditorState,
  { script }: ScriptEditorState,
): DecorationSet {
  const cursor = state.selection.main;
  if (!script || !cursor.empty) return Decoration.none;
  const line = state.doc.lineAt(cursor.head);
  const index = line.number - 1;
  const name = script.lines[index - 1];
  if (!name || !isAwaitingDialogue(script, index)) return Decoration.none;
  const nameDecoration = lineDecoration({ ...name, kind: "character" });
  const dialogueDecoration = lineDecoration(AWAITED_DIALOGUE);
  if (!nameDecoration || !dialogueDecoration) return Decoration.none;
  return Decoration.set([
    nameDecoration.range(state.doc.line(line.number - 1).from),
    dialogueDecoration.range(line.from),
  ]);
}

function classifiedState(doc: Text): ScriptEditorState {
  const script = classifyScript([...doc.iterLines()]);
  return {
    isScript: true,
    decorations: Decoration.set(
      decorationRanges(doc, script.lines, 0, doc.lines - 1),
    ),
    script,
  };
}

function editedState(
  value: ScriptEditorState,
  script: ClassifiedScript,
  transaction: Transaction,
): ScriptEditorState {
  const { doc } = transaction.state;
  const result = reclassify(script, lineSource(doc), changedLines(transaction));
  return {
    isScript: true,
    decorations: value.decorations.map(transaction.changes).update({
      filterFrom: doc.line(result.from + 1).from,
      filterTo: doc.line(result.to + 1).to,
      filter: () => false,
      add: decorationRanges(doc, result.script.lines, result.from, result.to),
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
  }
  return ranges;
}
