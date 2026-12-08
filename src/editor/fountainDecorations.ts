import { RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import type { EditorState, Extension, Text } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyLines } from "../fountain/classify";
import type { LineKind } from "../fountain/classify";
import { findUnderlineRanges } from "../fountain/emphasis";
import { lineClasses } from "../fountain/lineClasses";

export const recheckScriptNote = StateEffect.define();

const LINE_DECORATIONS = new Map<LineKind, Decoration>();

function lineDecoration(kind: LineKind): Decoration | null {
  const classes = lineClasses(kind);
  if (classes.length === 0) return null;
  let decoration = LINE_DECORATIONS.get(kind);
  if (!decoration) {
    decoration = Decoration.line({ class: classes.join(" ") });
    LINE_DECORATIONS.set(kind, decoration);
  }
  return decoration;
}

const UNDERLINE_DECORATION = Decoration.mark({ class: "fn-underline" });

const SCRIPT_EDITOR_ATTRIBUTES = { class: "fn-script" };

interface ScriptEditorState {
  readonly isScript: boolean;
  readonly decorations: DecorationSet;
}

export function fountainEditorExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  const scriptStateFor = (state: EditorState): ScriptEditorState => {
    const isScript = isScriptNote(state);
    return {
      isScript,
      decorations: isScript ? buildDecorations(state.doc) : Decoration.none,
    };
  };

  return StateField.define<ScriptEditorState>({
    create: scriptStateFor,
    update: (value, transaction) =>
      transaction.docChanged ||
      transaction.effects.some((effect) => effect.is(recheckScriptNote))
        ? scriptStateFor(transaction.state)
        : value,
    provide: (field) => [
      EditorView.decorations.from(field, (value) => value.decorations),
      EditorView.editorAttributes.from(field, (value) =>
        value.isScript ? SCRIPT_EDITOR_ATTRIBUTES : {},
      ),
    ],
  });
}

function buildDecorations(doc: Text): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  classifyLines([...doc.iterLines()]).forEach((line, index) => {
    const { from } = doc.line(index + 1);
    const decoration = lineDecoration(line.kind);
    if (decoration) builder.add(from, from, decoration);
    for (const range of findUnderlineRanges(line.text)) {
      builder.add(from + range.from, from + range.to, UNDERLINE_DECORATION);
    }
  });
  return builder.finish();
}
