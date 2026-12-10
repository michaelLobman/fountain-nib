import { ChangeSet, EditorSelection, EditorState } from "@codemirror/state";
import type {
  ChangeSpec,
  Extension,
  Line,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";
import { capitalizedLine } from "../fountain/capitals";
import { isTheEnd } from "../fountain/classify";
import type {
  ClassifiedLine,
  ClassifiedScript,
  LineKind,
} from "../fountain/classify";

const KINDS_FOLLOWED_BY_BLANK_LINE: ReadonlySet<LineKind> = new Set([
  "sceneHeading",
  "transition",
  "fadeIn",
]);

const KINDS_FORCED_WITH_QUOTE: ReadonlySet<LineKind> = new Set([
  "transition",
  "fadeIn",
  "centered",
]);

const CARRIED_QUOTE = /^\s*>\s*$/;
const QUOTE_MARKER = /^\s*>/;

export function capitalizeOnEnter(
  scriptOf: (state: EditorState) => ClassifiedScript | null,
): Extension {
  return EditorState.transactionFilter.of(
    (transaction): Transaction | readonly TransactionSpec[] => {
      const lineNumber = lineEndedByEnter(transaction);
      if (lineNumber === null) return transaction;
      const script = scriptOf(transaction.state);
      if (!script) return transaction;
      const followUp = changesAfterEnter(transaction, script, lineNumber);
      return followUp ? [transaction, followUp] : transaction;
    },
  );
}

function changesAfterEnter(
  transaction: Transaction,
  script: ClassifiedScript,
  lineNumber: number,
): TransactionSpec | null {
  const { doc, selection } = transaction.state;
  const line = doc.line(lineNumber);
  const changes: ChangeSpec[] = [];
  const capitalized = capitalizedLine(script, lineNumber - 1, line.text);
  if (capitalized !== null) {
    changes.push({ from: line.from, to: line.to, insert: capitalized });
  }
  const newLineChange = changeToNewLine(
    script.lines[lineNumber - 1],
    doc.line(lineNumber + 1),
  );
  if (newLineChange) changes.push(newLineChange);
  if (changes.length === 0) return null;
  const changeSet = ChangeSet.of(changes, doc.length);
  return {
    changes: changeSet,
    selection: EditorSelection.cursor(changeSet.mapPos(selection.main.head, 1)),
    sequential: true,
  };
}

function changeToNewLine(
  ended: ClassifiedLine | undefined,
  newLine: Line,
): ChangeSpec | null {
  if (!ended) return null;
  const carriedQuote =
    KINDS_FORCED_WITH_QUOTE.has(ended.kind) &&
    QUOTE_MARKER.test(ended.text) &&
    CARRIED_QUOTE.test(newLine.text)
      ? newLine.text.length
      : 0;
  const addsBlankLine =
    KINDS_FOLLOWED_BY_BLANK_LINE.has(ended.kind) && !isTheEnd(ended.text);
  if (carriedQuote === 0 && !addsBlankLine) return null;
  return {
    from: newLine.from,
    to: newLine.from + carriedQuote,
    insert: addsBlankLine ? "\n" : "",
  };
}

function lineEndedByEnter(transaction: Transaction): number | null {
  if (
    !transaction.docChanged ||
    !transaction.isUserEvent("input") ||
    transaction.isUserEvent("input.paste") ||
    transaction.isUserEvent("input.drop")
  ) {
    return null;
  }
  const { doc } = transaction.startState;
  let lineNumber: number | null = null;
  let changeCount = 0;
  transaction.changes.iterChanges((fromA, toA, _fromB, _toB, inserted) => {
    changeCount++;
    const line = doc.lineAt(fromA);
    const isNewline =
      toA === line.to &&
      !doc.sliceString(fromA, toA).trim() &&
      fromA > line.from &&
      inserted.lines === 2 &&
      inserted.line(1).length === 0 &&
      isNewLineStart(inserted.line(2).text);
    lineNumber = isNewline ? line.number : null;
  });
  return changeCount === 1 ? lineNumber : null;
}

function isNewLineStart(text: string): boolean {
  return !text.trim() || CARRIED_QUOTE.test(text);
}
