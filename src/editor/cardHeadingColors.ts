import { StateEffect, StateField } from "@codemirror/state";
import type { EditorState, Extension, Range } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import type { DecorationSet } from "@codemirror/view";
import { CARD_COLORS, cardHeadings } from "../beats/boardText";
import type { CardColor } from "../beats/boardText";

export const recheckBeatsNote = StateEffect.define();

const HEADING_DECORATIONS = new Map<CardColor, Decoration>(
  CARD_COLORS.map((color) => [
    color,
    Decoration.line({
      class: "fn-card-heading",
      attributes: { "data-fn-card-color": color },
    }),
  ]),
);

interface HeadingColors {
  readonly enabled: boolean;
  readonly decorations: DecorationSet;
}

export function cardHeadingColors(
  isBoardNote: (state: EditorState) => boolean,
): Extension {
  const colorsFor = (state: EditorState, enabled: boolean): HeadingColors => ({
    enabled,
    decorations: enabled ? headingDecorations(state) : Decoration.none,
  });
  return StateField.define<HeadingColors>({
    create: (state) => colorsFor(state, isBoardNote(state)),
    update: (colors, transaction) => {
      if (transaction.effects.some((effect) => effect.is(recheckBeatsNote))) {
        return colorsFor(transaction.state, isBoardNote(transaction.state));
      }
      if (!transaction.docChanged || !colors.enabled) return colors;
      return colorsFor(transaction.state, true);
    },
    provide: (field) =>
      EditorView.decorations.from(field, (colors) => colors.decorations),
  });
}

function headingDecorations(state: EditorState): DecorationSet {
  const { doc } = state;
  const lines = doc.toJSON();
  const ranges: Range<Decoration>[] = [];
  for (const { line, color } of cardHeadings(lines)) {
    const decoration = HEADING_DECORATIONS.get(color);
    if (decoration) ranges.push(decoration.range(doc.line(line + 1).from));
  }
  return Decoration.set(ranges);
}
