import { EditorState } from "@codemirror/state";
import type {
  Extension,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";
import { capitalizedLine } from "../fountain/capitals";
import type { ClassifiedScript } from "../fountain/classify";

export function capitalizeOnEnter(
  scriptOf: (state: EditorState) => ClassifiedScript | null,
): Extension {
  return EditorState.transactionFilter.of(
    (transaction): Transaction | readonly TransactionSpec[] => {
      const lineNumber = lineEndedByEnter(transaction);
      if (lineNumber === null) return transaction;
      const script = scriptOf(transaction.state);
      const line = transaction.state.doc.line(lineNumber);
      const capitalized = script
        ? capitalizedLine(script, lineNumber - 1, line.text)
        : null;
      if (capitalized === null) return transaction;
      return [
        transaction,
        {
          changes: { from: line.from, to: line.to, insert: capitalized },
          sequential: true,
        },
      ];
    },
  );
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
      !inserted.line(2).text.trim();
    lineNumber = isNewline ? line.number : null;
  });
  return changeCount === 1 ? lineNumber : null;
}
