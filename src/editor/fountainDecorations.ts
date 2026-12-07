import { RangeSetBuilder, StateEffect, StateField } from "@codemirror/state";
import type { EditorState, Extension, Text } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyLines } from "../fountain/classify";
import type { LineKind } from "../fountain/classify";
import { findUnderlineRanges } from "../fountain/emphasis";

export const recheckScriptNote = StateEffect.define();

const LINE_DECORATIONS: Partial<Record<LineKind, Decoration>> = {
  titlePage: Decoration.line({ class: "fn-title-page" }),
  sceneHeading: Decoration.line({ class: "fn-scene-heading" }),
  character: Decoration.line({ class: "fn-character" }),
  dialogue: Decoration.line({ class: "fn-dialogue" }),
  parenthetical: Decoration.line({ class: "fn-parenthetical" }),
  transition: Decoration.line({ class: "fn-transition" }),
  fadeIn: Decoration.line({ class: "fn-transition fn-fade-in" }),
  centered: Decoration.line({ class: "fn-centered" }),
  pageBreak: Decoration.line({ class: "fn-page-break" }),
};

const UNDERLINE_DECORATION = Decoration.mark({ class: "fn-underline" });

export function fountainEditorExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  const decorationsFor = (state: EditorState): DecorationSet =>
    isScriptNote(state) ? buildDecorations(state.doc) : Decoration.none;

  return StateField.define<DecorationSet>({
    create: decorationsFor,
    update: (decorations, transaction) =>
      transaction.docChanged ||
      transaction.effects.some((effect) => effect.is(recheckScriptNote))
        ? decorationsFor(transaction.state)
        : decorations,
    provide: (field) => EditorView.decorations.from(field),
  });
}

function buildDecorations(doc: Text): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  classifyLines([...doc.iterLines()]).forEach((line, index) => {
    const { from } = doc.line(index + 1);
    const lineDecoration = LINE_DECORATIONS[line.kind];
    if (lineDecoration) builder.add(from, from, lineDecoration);
    for (const range of findUnderlineRanges(line.text)) {
      builder.add(from + range.from, from + range.to, UNDERLINE_DECORATION);
    }
  });
  return builder.finish();
}
