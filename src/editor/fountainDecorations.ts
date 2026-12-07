/**
 * CodeMirror extension that styles Fountain elements by adding a CSS class to
 * each recognized line. It only reads the document; it never changes text.
 */
import { RangeSetBuilder, StateField } from "@codemirror/state";
import type { Text } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { classifyLines } from "../fountain/classify";
import type { LineKind } from "../fountain/classify";

const LINE_DECORATIONS: Partial<Record<LineKind, Decoration>> = {
  sceneHeading: Decoration.line({ class: "fn-scene-heading" }),
};

/**
 * Classification depends on earlier lines (frontmatter, code fences), so the
 * whole document is reclassified on every change. That is a single linear
 * pass, which is cheap at screenplay length (see docs/DESIGN.md#architecture).
 */
export const fountainDecorations = StateField.define<DecorationSet>({
  create: (state) => buildDecorations(state.doc),
  update: (decorations, transaction) =>
    transaction.docChanged
      ? buildDecorations(transaction.state.doc)
      : decorations,
  provide: (field) => EditorView.decorations.from(field),
});

function buildDecorations(doc: Text): DecorationSet {
  const kinds = classifyLines([...doc.iterLines()]);
  const builder = new RangeSetBuilder<Decoration>();
  kinds.forEach((kind, index) => {
    const decoration = LINE_DECORATIONS[kind];
    if (!decoration) return;
    const { from } = doc.line(index + 1);
    builder.add(from, from, decoration);
  });
  return builder.finish();
}
