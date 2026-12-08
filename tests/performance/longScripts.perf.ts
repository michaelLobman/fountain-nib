import { afterAll, describe, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { fountainEditorExtension } from "../../src/editor/fountainDecorations";
import { renderPdf } from "../../src/export/pdf";
import { layoutScriptDocument } from "../../src/export/scriptDocument";
import { COURIER_PRIME } from "../../src/fonts/courierPrime";
import { longScript, scriptPageCount } from "../support/longScript";

// Timings only: nothing here fails on speed, because timings vary by machine.
// Run with `npm run bench` and compare the table before and after a change.

const PAGE_COUNTS = [90, 120, 150, 180];
const WARMUP_RUNS = 3;
const KEYSTROKES = 50;
const EXPORT_RUNS = 5;

interface Row {
  readonly pages: number;
  readonly lines: number;
  readonly "keystroke (ms)": number;
  readonly "export layout (ms)": number;
  readonly "PDF render (ms)": number;
}

const rows: Row[] = [];

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? (sorted[middle] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
}

async function medianTime(
  runs: number,
  action: () => unknown,
): Promise<number> {
  for (let i = 0; i < WARMUP_RUNS; i++) await action();
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    const start = performance.now();
    await action();
    times.push(performance.now() - start);
  }
  return Math.round(median(times) * 10) / 10;
}

/** Types one character at a time into the middle of the script. */
function typist(text: string): () => void {
  let state = EditorState.create({
    doc: text,
    extensions: fountainEditorExtension(() => true),
  });
  let position = text.indexOf("Where is it?", Math.floor(text.length / 2));
  return () => {
    state = state.update({ changes: { from: position, insert: "x" } }).state;
    position++;
  };
}

describe("long scripts", () => {
  for (const pages of PAGE_COUNTS) {
    it(`${String(pages)} pages`, async () => {
      const text = longScript(pages);
      const document = (): ReturnType<typeof layoutScriptDocument> =>
        layoutScriptDocument(text, undefined, "Long Script");
      const laidOut = document();

      rows.push({
        pages: scriptPageCount(text),
        lines: text.split("\n").length,
        "keystroke (ms)": await medianTime(KEYSTROKES, typist(text)),
        "export layout (ms)": await medianTime(EXPORT_RUNS, document),
        "PDF render (ms)": await medianTime(EXPORT_RUNS, () =>
          renderPdf(laidOut.pages, COURIER_PRIME, laidOut.info),
        ),
      });
    });
  }

  afterAll(() => {
    console.table(rows);
  });
});
