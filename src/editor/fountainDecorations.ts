/**
 * CodeMirror extension that styles Fountain elements by adding a CSS class to
 * each recognized line. It only reads the document; it never changes text.
 *
 * Styling applies only to script notes. Whether the current note is one is
 * answered by a predicate the host supplies (see `fountainEditorExtension`),
 * so this module stays free of Obsidian imports. The host dispatches
 * `recheckScriptNote` when something outside the document changes the answer,
 * such as a rename or a frontmatter update.
 */
import {
  Facet,
  RangeSetBuilder,
  StateEffect,
  StateField,
} from "@codemirror/state";
import type { EditorState, Extension, Text } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyLines } from "../fountain/classify";
import type { ClassifiedLine, LineKind } from "../fountain/classify";
import { findUnderlineRanges } from "../fountain/emphasis";
import type { TextRange } from "../fountain/emphasis";

/** Answers whether the note shown in this editor state is a script note. */
export type ScriptNotePredicate = (state: EditorState) => boolean;

/** Tells the editor to ask the predicate again. */
export const recheckScriptNote = StateEffect.define();

const scriptNotePredicate = Facet.define<
  ScriptNotePredicate,
  ScriptNotePredicate
>({
  combine: (predicates) => predicates[0] ?? (() => false),
});

/** One line class per screenplay element; `styles.css` defines the look. */
const LINE_DECORATIONS: Partial<Record<LineKind, Decoration>> = {
  sceneHeading: Decoration.line({ class: "fn-scene-heading" }),
  character: Decoration.line({ class: "fn-character" }),
  dialogue: Decoration.line({ class: "fn-dialogue" }),
  parenthetical: Decoration.line({ class: "fn-parenthetical" }),
  transition: Decoration.line({ class: "fn-transition" }),
  centered: Decoration.line({ class: "fn-centered" }),
  pageBreak: Decoration.line({ class: "fn-page-break" }),
};

const UNDERLINE_DECORATION = Decoration.mark({ class: "fn-underline" });

/** Kinds with no screenplay prose, so no `_underline_` to find. */
const KINDS_WITHOUT_EMPHASIS: ReadonlySet<LineKind> = new Set([
  "markdown",
  "blank",
  "pageBreak",
]);

interface FountainEditorState {
  readonly isScriptNote: boolean;
  readonly decorations: DecorationSet;
  /** The document `decorations` were built from. */
  readonly doc: Text;
}

/**
 * Classification depends on earlier lines (frontmatter, code fences), so the
 * whole document is reclassified on every change. That is a single linear
 * pass, which is cheap at screenplay length (see docs/DESIGN.md#architecture).
 */
const fountainField = StateField.define<FountainEditorState>({
  create: (state) => computeState(state),
  update: (value, transaction) => {
    const recheckRequested = transaction.effects.some((effect) =>
      effect.is(recheckScriptNote),
    );
    return transaction.docChanged || recheckRequested
      ? computeState(transaction.state, value)
      : value;
  },
  provide: (field) =>
    EditorView.decorations.from(field, (value) => value.decorations),
});

/** The editor extension: Fountain styling, shown only when `isScriptNote` says so. */
export function fountainEditorExtension(
  isScriptNote: ScriptNotePredicate,
): Extension {
  return [scriptNotePredicate.of(isScriptNote), fountainField];
}

/**
 * Asks the predicate and builds decorations for script notes. A recheck that
 * changes nothing (same document, still a script note) reuses the previous
 * value instead of reclassifying.
 */
function computeState(
  state: EditorState,
  previous?: FountainEditorState,
): FountainEditorState {
  const { doc } = state;
  const isScriptNote = state.facet(scriptNotePredicate)(state);
  if (!isScriptNote) {
    return { isScriptNote, decorations: Decoration.none, doc };
  }
  if (previous?.isScriptNote && previous.doc === doc) return previous;
  return { isScriptNote, decorations: buildDecorations(doc), doc };
}

function buildDecorations(doc: Text): DecorationSet {
  const lines = classifyLines([...doc.iterLines()]);
  const builder = new RangeSetBuilder<Decoration>();
  lines.forEach((line, index) => {
    // Decorations must be added in document order: the line decoration sits
    // at the line start, before any marks within the line.
    const { from } = doc.line(index + 1);
    const lineDecoration = LINE_DECORATIONS[line.kind];
    if (lineDecoration) builder.add(from, from, lineDecoration);
    for (const range of emphasisRanges(line)) {
      builder.add(from + range.from, from + range.to, UNDERLINE_DECORATION);
    }
  });
  return builder.finish();
}

function emphasisRanges(line: ClassifiedLine): readonly TextRange[] {
  return KINDS_WITHOUT_EMPHASIS.has(line.kind)
    ? []
    : findUnderlineRanges(line.text);
}
