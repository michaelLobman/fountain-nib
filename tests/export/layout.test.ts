import { PAPERS } from "../../src/export/paper";
import { describe, expect, it } from "vitest";
import { layoutScript } from "../../src/export/layout";
import type { Page } from "../../src/export/page";
import { plainText } from "../../src/export/styledText";

const LINES_PER_PAGE = PAPERS.letter.linesPerPage;
const TEXT_LINES_PER_PAGE = LINES_PER_PAGE - 1;

function layout(script: string): Page[] {
  return layoutScript(script.split("\n"), PAPERS.letter);
}

function pageText(page: Page | undefined): string[] {
  if (!page) return [];
  const rows: string[] = new Array<string>(lastRow(page) + 1).fill("");
  for (const line of page.lines) {
    rows[line.row] = " ".repeat(line.column) + plainText(line.runs);
  }
  return rows;
}

function lastRow(page: Page): number {
  return Math.max(-1, ...page.lines.map((line) => line.row));
}

function words(count: number): string {
  return Array.from({ length: count }, () => "w".repeat(9)).join(" ");
}

function actionLines(count: number, label = "Line"): string {
  return Array.from(
    { length: count },
    (_, i) => `${label} ${String(i + 1)}.`,
  ).join("\n");
}

describe("layoutScript: elements", () => {
  it("places each element at its screenplay position", () => {
    const pages = layout(
      [
        "int. kitchen - night",
        "",
        "Mara slams the drawer.",
        "",
        "MARA",
        "(quietly)",
        "Where is it?",
        "",
        "CUT TO:",
        "",
        ">THE END<",
      ].join("\n"),
    );
    expect(pageText(pages[0])).toEqual([
      "INT. KITCHEN - NIGHT",
      "",
      "Mara slams the drawer.",
      "",
      " ".repeat(20) + "MARA",
      " ".repeat(14) + "(quietly)",
      " ".repeat(10) + "Where is it?",
      "",
      " ".repeat(53) + "CUT TO:",
      "",
      " ".repeat(26) + "THE END",
    ]);
  });

  it("removes forcing characters", () => {
    const pages = layout(
      ".flashback\n\n!SILENCE.\n\n@McCLANE\nYippee.\n\n> FADE OUT.",
    );
    expect(pageText(pages[0]).map((row) => row.trim())).toEqual([
      "FLASHBACK",
      "",
      "SILENCE.",
      "",
      "McCLANE",
      "Yippee.",
      "",
      "FADE OUT.",
    ]);
  });

  it.each(["FADE IN:", ">FADE IN:"])("prints %j flush left", (line) => {
    expect(pageText(layout(line)[0])).toEqual(["FADE IN:"]);
  });

  it("keeps action's indent, as Fountain does and the editor shows", () => {
    const pages = layout("Flush.\n   Indented by three.\n\t!Forced, tabbed.");
    expect(pageText(pages[0])).toEqual([
      "Flush.",
      "   Indented by three.",
      "    Forced, tabbed.",
    ]);
  });

  it("wraps dialogue at 35 columns", () => {
    const speech = "I told you a hundred times not to open that drawer.";
    const rows = pageText(layout(`MARA\n${speech}`)[0]);
    expect(rows.slice(1).map((row) => row.trim())).toEqual([
      "I told you a hundred times not to",
      "open that drawer.",
    ]);
    expect(rows[1]?.startsWith(" ".repeat(10) + "I")).toBe(true);
  });

  it("keeps consecutive action lines together and separates blocks with one blank line", () => {
    expect(pageText(layout("One.\nTwo.\n\n\n\nThree.")[0])).toEqual([
      "One.",
      "Two.",
      "",
      "Three.",
    ]);
  });

  it("puts two blank lines before a scene heading", () => {
    expect(pageText(layout("Go.\n\nINT. HALL - DAY\n\nShe runs.")[0])).toEqual([
      "Go.",
      "",
      "",
      "INT. HALL - DAY",
      "",
      "She runs.",
    ]);
  });

  it.each(["> cut to black.", "fade in:"])(
    "prints transition %j in capitals",
    (line) => {
      expect(pageText(layout(line)[0])[0]?.trim()).toBe(
        line.replace(">", "").trim().toUpperCase(),
      );
    },
  );

  it("prints scene headings in bold", () => {
    const line = layout(".flashback")[0]?.lines[0];
    expect(line?.runs.every((run) => run.style.bold)).toBe(true);
  });

  it("leaves out a Fountain title page", () => {
    const pages = layout("Title: The Test\nAuthor: Mike\n\nGo.");
    expect(pageText(pages[0])).toEqual(["Go."]);
  });

  it("leaves out Markdown, comments, and embed-only lines", () => {
    const pages = layout(
      [
        "---",
        "title: X",
        "---",
        "# Act one",
        "",
        "Go. %% note %%",
        "",
        "![[board.png]]",
      ].join("\n"),
    );
    expect(pageText(pages[0]).map((row) => row.trimEnd())).toEqual(["Go."]);
  });

  it("leaves out Fountain [[notes]], inline and on their own lines", () => {
    const pages = layout(
      [
        "Mara [[too slow?]] waits.",
        "",
        "[[Check the",
        "timeline here.]]",
        "",
        "MARA [[louder]]",
        "Go [[or stay]] now.",
      ].join("\n"),
    );
    expect(pageText(pages[0]).map((row) => row.trimEnd())).toEqual([
      "Mara waits.",
      "",
      `${" ".repeat(20)}MARA`,
      `${" ".repeat(10)}Go now.`,
    ]);
  });

  it("keeps a character whose speech is only an embed", () => {
    const pages = layout("Go.\n\nMARA\n![[shrug.png]]");
    expect(pageText(pages[0]).map((row) => row.trimEnd())).toEqual([
      "Go.",
      "",
      `${" ".repeat(20)}MARA`,
    ]);
  });

  it("closes the gap an inline comment leaves", () => {
    const pages = layout(
      "Mara %%check this later%% waits.\n\nMARA\nWhere %%todo%% is it?",
    );
    expect(pageText(pages[0])).toEqual([
      "Mara waits.",
      "",
      " ".repeat(20) + "MARA",
      " ".repeat(10) + "Where is it?",
    ]);
  });

  it.each(["CUT TO:", "FADE IN:"])("prints %j in bold", (text) => {
    const line = layout(text)[0]?.lines[0];
    expect(line?.runs.every((run) => run.style.bold)).toBe(true);
  });

  it("keeps emphasis styles", () => {
    const line = layout("She *never* lies.")[0]?.lines[0];
    expect(line?.runs.map((run) => run.style.italic)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("returns no pages for an empty script", () => {
    expect(layout("")).toEqual([]);
  });
});

describe("layoutScript: pages", () => {
  it("numbers pages from page 2", () => {
    const pages = layout(`One.\n\n===\n\nTwo.\n\n===\n\nThree.`);
    expect(pages.map((page) => page.numberLabel)).toEqual([null, "2.", "3."]);
  });

  it("starts a new page at ===", () => {
    const pages = layout("One.\n\n===\n\nTwo.");
    expect(pages.map((page) => pageText(page))).toEqual([["One."], ["Two."]]);
  });

  it("ignores === at the start of a page", () => {
    expect(layout("===\n\nOne.\n\n===\n\n===\n\nTwo.")).toHaveLength(2);
  });

  it("fills an A4 page with at most 58 lines of text", () => {
    const pages = layoutScript(actionLines(61).split("\n"), PAPERS.a4);
    expect(pages.map((page) => page.lines.length)).toEqual([58, 3]);
  });

  it("fills a page with at most 54 lines of text", () => {
    const pages = layout(actionLines(TEXT_LINES_PER_PAGE + 3));
    expect(pages.map((page) => page.lines.length)).toEqual([
      TEXT_LINES_PER_PAGE,
      3,
    ]);
  });

  it("lets (MORE) take the line below the last line of text", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 4, "Fill");
    const pages = layout(`${filler}\n\nMARA\n${actionLines(6)}`);
    expect(pageText(pages[0])).toHaveLength(LINES_PER_PAGE);
    expect(
      pageText(pages[0])
        .slice(-3)
        .map((row) => row.trim()),
    ).toEqual(["Line 1.", "Line 2.", "(MORE)"]);
  });

  it("splits long action, leaving at least two lines on each page", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 3, "Fill");
    const pages = layout(`${filler}\n\n${actionLines(4)}`);
    expect(pageText(pages[0]).slice(-2)).toEqual(["Line 1.", "Line 2."]);
    expect(pageText(pages[1])).toEqual(["Line 3.", "Line 4."]);
  });

  it("moves short action to the next page rather than split off one line", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 3, "Fill");
    const pages = layout(`${filler}\n\n${actionLines(3)}`);
    expect(pageText(pages[1])).toEqual(["Line 1.", "Line 2.", "Line 3."]);
  });

  it("does not split action after a line that ends inside a word", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 3, "Fill");
    const action = `${words(11)} abcd-efghijkl ${words(11)}`;
    const pages = layout(`${filler}\n\n${action}`);
    expect(pageText(pages[0]).at(-1)).toBe(
      `Fill ${String(TEXT_LINES_PER_PAGE - 3)}.`,
    );
    expect(pageText(pages[1])).toHaveLength(4);
    expect(pageText(pages[1])[1]?.endsWith("abcd-")).toBe(true);
  });

  it("does not leave a scene heading alone at the bottom of a page", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 3, "Fill");
    const pages = layout(
      `${filler}\n\nINT. HALL - DAY\n\nShe runs.\nShe stops.`,
    );
    expect(pageText(pages[1])).toEqual([
      "INT. HALL - DAY",
      "",
      "She runs.",
      "She stops.",
    ]);
  });

  it("starts a scene heading at the top of a page without blank lines", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE, "Fill");
    const pages = layout(`${filler}\n\nINT. HALL - DAY\n\nShe runs.`);
    expect(pageText(pages[1])).toEqual(["INT. HALL - DAY", "", "She runs."]);
  });

  it("carries the end of the action over with a transition that doesn't fit", () => {
    const pages = layout(`${actionLines(TEXT_LINES_PER_PAGE - 1)}\n\nCUT TO:`);
    expect(pageText(pages[0]).at(-1)).toBe("Line 51.");
    expect(pageText(pages[1]).map((row) => row.trim())).toEqual([
      "Line 52.",
      "Line 53.",
      "",
      "CUT TO:",
    ]);
  });

  it("moves short action whole rather than leave a transition alone", () => {
    const filler = actionLines(50, "Fill");
    const pages = layout(`${filler}\n\n${actionLines(3)}\n\nCUT TO:`);
    expect(pageText(pages[0]).at(-1)).toBe("Fill 50.");
    expect(pageText(pages[1]).map((row) => row.trim())).toEqual([
      "Line 1.",
      "Line 2.",
      "Line 3.",
      "",
      "CUT TO:",
    ]);
  });

  it("keeps FADE OUT and THE END together with the action before them", () => {
    const pages = layout(
      `${actionLines(TEXT_LINES_PER_PAGE - 3)}\n\nFADE OUT.\n\nTHE END`,
    );
    expect(pageText(pages[1]).map((row) => row.trim())).toEqual([
      "Line 50.",
      "Line 51.",
      "",
      "FADE OUT.",
      "",
      "THE END",
    ]);
  });

  it("does not leave a character name alone at the bottom of a page", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 3, "Fill");
    const pages = layout(`${filler}\n\nMARA\nOne.\nTwo.`);
    expect(pageText(pages[1]).map((row) => row.trim())).toEqual([
      "MARA",
      "One.",
      "Two.",
    ]);
  });

  it("splits long dialogue with (MORE) and (CONT'D)", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 5, "Fill");
    const pages = layout(`${filler}\n\nMARA (V.O.)\n${actionLines(6)}`);
    expect(
      pageText(pages[0])
        .slice(-5)
        .map((row) => row.trim()),
    ).toEqual(["MARA (V.O.)", "Line 1.", "Line 2.", "Line 3.", "(MORE)"]);
    expect(pageText(pages[1]).map((row) => row.trim())).toEqual([
      "MARA (V.O.) (CONT'D)",
      "Line 4.",
      "Line 5.",
      "Line 6.",
    ]);
  });

  it.each(["MARA (CONT'D)", "MARA (CONT’D)", "MARA (cont'd)"])(
    "does not repeat (CONT'D) after %s",
    (name) => {
      const filler = actionLines(TEXT_LINES_PER_PAGE - 5, "Fill");
      const pages = layout(`${filler}\n\n${name}\n${actionLines(6)}`);
      expect(pageText(pages[1])[0]?.trim()).toBe(name.toUpperCase());
    },
  );

  it("prints a known name typed in lowercase in capitals", () => {
    const pages = layout("MATT\nHi.\n\nMatt (v.o.)\nBye.");
    expect(pageText(pages[0]).map((row) => row.trim())).toEqual([
      "MATT",
      "Hi.",
      "",
      "MATT (V.O.)",
      "Bye.",
    ]);
  });

  it("prints a forced name as typed, without the @", () => {
    const pages = layout("@McCLANE\nYippee.");
    expect(pageText(pages[0])[0]?.trim()).toBe("McCLANE");
  });

  it("does not end a page on a parenthetical", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 6, "Fill");
    const pages = layout(
      `${filler}\n\nMARA\nOne.\nTwo.\n(beat)\nThree.\nFour.`,
    );
    expect(
      pageText(pages[0])
        .slice(-2)
        .map((row) => row.trim()),
    ).toEqual(["Two.", "(MORE)"]);
    expect(pageText(pages[1])[1]?.trim()).toBe("(beat)");
  });

  it("prefers to split dialogue after a sentence ends", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 7, "Fill");
    const speech = ["One.", "Two.", "three", "four", "five", "six"].join("\n");
    const pages = layout(`${filler}\n\nMARA\n${speech}`);
    expect(
      pageText(pages[0])
        .slice(-3)
        .map((row) => row.trim()),
    ).toEqual(["One.", "Two.", "(MORE)"]);
    expect(pageText(pages[1])[1]?.trim()).toBe("three");
  });

  it("does not split dialogue after a line that ends inside a word", () => {
    const filler = actionLines(TEXT_LINES_PER_PAGE - 4, "Fill");
    const speech = `${words(5)} abcdefghijklm-nopqrstuvw ${words(6)}`;
    const pages = layout(`${filler}\n\nMARA\n${speech}`);
    expect(pageText(pages[0]).at(-1)).toBe(
      `Fill ${String(TEXT_LINES_PER_PAGE - 4)}.`,
    );
    expect(pageText(pages[1])[0]?.trim()).toBe("MARA");
    expect(pageText(pages[1])[2]?.trim().endsWith("abcdefghijklm-")).toBe(true);
  });

  it("splits a speech longer than a page more than once", () => {
    const pages = layout(`MARA\n${actionLines(120)}`);
    expect(pages.length).toBe(3);
    expect(pages.every((page) => page.lines.length <= LINES_PER_PAGE)).toBe(
      true,
    );
    expect(pageText(pages[2])[0]?.trim()).toBe("MARA (CONT'D)");
  });
});
