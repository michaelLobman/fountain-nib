import { ChangeSet, EditorState } from "@codemirror/state";
import type {
  ChangeSpec,
  Extension,
  Transaction,
  TransactionSpec,
} from "@codemirror/state";

const ELLIPSIS = "…";
const THREE_PERIODS = "...";
const HYPHEN = "-";
const EM_DASH = "—";
/** Text before a typed "--" that marks a fence or rule, not a dash. */
const ONLY_HYPHENS = /^-*$/;

/**
 * Normalizes punctuation as the writer types in a script note:
 * - the ellipsis character phone keyboards substitute for three periods
 *   (iOS smart punctuation) goes back to the three periods typed;
 * - two typed hyphens become an em dash, as phone keyboards already do.
 * Pasted or dropped text is kept as is.
 */
export function typedPunctuationExtension(
  isScriptNote: (state: EditorState) => boolean,
): Extension {
  return EditorState.transactionFilter.of((transaction) => {
    if (!isTyping(transaction)) return transaction;
    const fix = punctuationFix(transaction);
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

function punctuationFix(transaction: Transaction): ChangeSet | null {
  const changes: ChangeSpec[] = [];
  transaction.changes.iterChanges((_fromA, _toA, fromB, _toB, inserted) => {
    const text = inserted.toString();
    changes.push(...ellipsisChanges(text, fromB));
    const dash = emDashChange(transaction, text, fromB);
    if (dash) changes.push(dash);
  });
  if (changes.length === 0) return null;
  return ChangeSet.of(changes, transaction.newDoc.length);
}

/** Replaces each ellipsis in inserted text with three periods. */
function ellipsisChanges(text: string, insertedAt: number): ChangeSpec[] {
  const changes: ChangeSpec[] = [];
  for (
    let index = text.indexOf(ELLIPSIS);
    index !== -1;
    index = text.indexOf(ELLIPSIS, index + 1)
  ) {
    const from = insertedAt + index;
    changes.push({ from, to: from + 1, insert: THREE_PERIODS });
  }
  return changes;
}

/**
 * Turns a typed hyphen and the hyphen before it into an em dash, unless
 * only hyphens precede them on the line, as in a "---" frontmatter fence.
 */
function emDashChange(
  transaction: Transaction,
  text: string,
  insertedAt: number,
): ChangeSpec | null {
  if (text !== HYPHEN || insertedAt === 0) return null;
  const doc = transaction.newDoc;
  const from = insertedAt - 1;
  if (doc.sliceString(from, insertedAt) !== HYPHEN) return null;
  const line = doc.lineAt(from);
  if (ONLY_HYPHENS.test(doc.sliceString(line.from, from))) return null;
  return { from, to: insertedAt + 1, insert: EM_DASH };
}
