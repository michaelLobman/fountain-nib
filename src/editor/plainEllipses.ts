import { ChangeSet, EditorState } from "@codemirror/state";
import type {
  ChangeSpec,
  Extension,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";

const ELLIPSIS = "…";
const THREE_PERIODS = "...";

/**
 * Turns the ellipsis character that phone keyboards substitute for three
 * typed periods (iOS smart punctuation) back into the periods the writer
 * typed. Only typing is affected: pasted or dropped text is kept as is.
 */
export function plainEllipsesExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    if (!isTyping(transaction)) return transaction;
    const fix = ellipsisFix(transaction);
    if (!fix || !isScriptNote(transaction.startState)) return transaction;
    const spec: TransactionSpec = {
      changes: fix,
      selection: transaction.newSelection.map(fix, 1),
      sequential: true,
    };
    return [transaction, spec];
  });
}

function isTyping(transaction: Transaction): boolean {
  return (
    transaction.docChanged &&
    transaction.isUserEvent("input") &&
    !transaction.isUserEvent("input.paste") &&
    !transaction.isUserEvent("input.drop")
  );
}

/** Replaces each ellipsis the transaction inserted with three periods. */
function ellipsisFix(transaction: Transaction): ChangeSet | null {
  const changes: ChangeSpec[] = [];
  transaction.changes.iterChanges((_fromA, _toA, fromB, _toB, inserted) => {
    const text = inserted.toString();
    for (
      let index = text.indexOf(ELLIPSIS);
      index !== -1;
      index = text.indexOf(ELLIPSIS, index + 1)
    ) {
      const from = fromB + index;
      changes.push({ from, to: from + 1, insert: THREE_PERIODS });
    }
  });
  if (changes.length === 0) return null;
  return ChangeSet.of(changes, transaction.newDoc.length);
}
