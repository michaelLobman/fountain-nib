import { ChangeSet, EditorState } from "@codemirror/state";
import type {
  ChangeSpec,
  Extension,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";

/**
 * Characters phone keyboards substitute as the writer types (iOS smart
 * punctuation), and the typewriter characters screenplays use instead.
 */
const PLAIN_PUNCTUATION: ReadonlyMap<string, string> = new Map([
  ["…", "..."],
  ["—", "--"],
]);

/**
 * Keeps script notes in the typewriter punctuation screenplays use by
 * undoing smart punctuation as the writer types: an ellipsis character goes
 * back to three periods and an em dash back to two hyphens. Pasted or
 * dropped text is kept as is.
 */
export function typedPunctuationExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    if (!isTyping(transaction)) return transaction;
    const fix = plainPunctuationFix(transaction);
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

/** Replaces each smart punctuation character the transaction inserted. */
function plainPunctuationFix(transaction: Transaction): ChangeSet | null {
  const changes: ChangeSpec[] = [];
  transaction.changes.iterChanges((_fromA, _toA, fromB, _toB, inserted) => {
    const text = inserted.toString();
    for (let index = 0; index < text.length; index++) {
      const plain = PLAIN_PUNCTUATION.get(text.charAt(index));
      if (plain === undefined) continue;
      const from = fromB + index;
      changes.push({ from, to: from + 1, insert: plain });
    }
  });
  if (changes.length === 0) return null;
  return ChangeSet.of(changes, transaction.newDoc.length);
}
