import { ChangeSet, EditorSelection, EditorState } from "@codemirror/state";
import type {
  ChangeSpec,
  Extension,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";
import { capitalizedLine } from "../fountain/capitals";
import type { ClassifiedScript, LineKind } from "../fountain/classify";

const KINDS_FOLLOWED_BY_BLANK_LINE: ReadonlySet<LineKind> = new Set([
  "sceneHeading",
  "transition",
  "fadeIn",
]);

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
  const kind = script.lines[lineNumber - 1]?.kind;
  if (kind && KINDS_FOLLOWED_BY_BLANK_LINE.has(kind)) {
    changes.push({ from: doc.line(lineNumber + 1).from, insert: "\n" });
  }
  if (changes.length === 0) return null;
  const changeSet = ChangeSet.of(changes, doc.length);
  return {
    changes: changeSet,
    selection: EditorSelection.cursor(changeSet.mapPos(selection.main.head, 1)),
    sequential: true,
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
      !inserted.line(2).text.trim();
    lineNumber = isNewline ? line.number : null;
  });
  return changeCount === 1 ? lineNumber : null;
}
