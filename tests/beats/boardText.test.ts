import { describe, expect, it } from "vitest";
import {
  cardHeadings,
  normalizeBoard,
  parseBoard,
  singleLineTitle,
  writeBoard,
} from "../../src/beats/boardText";
import type { Card } from "../../src/beats/boardText";
import { seededRandom } from "../support/randomEdits";

const NOTE = `---
beats: true
---

## Mike hates his software

He loses a page to autoformatting.

## He builds his own %%orange%%
`;

function cardsOf(
  text: string,
): Pick<Card, "title" | "description" | "color">[] {
  return parseBoard(text).cards.map(({ title, description, color }) => ({
    title,
    description,
    color,
  }));
}

function edited(text: string, change: (cards: Card[]) => Card[]): string {
  const board = parseBoard(text);
  return writeBoard({ ...board, cards: change([...board.cards]) });
}

describe("parseBoard", () => {
  it("reads each ## heading as a card with the text under it", () => {
    expect(cardsOf(NOTE)).toEqual([
      {
        title: "Mike hates his software",
        description: "He loses a page to autoformatting.",
        color: "sky",
      },
      { title: "He builds his own", description: "", color: "orange" },
    ]);
  });

  it("keeps the frontmatter and text above the first card as the preamble", () => {
    const text = "---\nbeats: true\n---\nSome notes.\n\n## First\n";
    expect(parseBoard(text).preamble).toBe(
      "---\nbeats: true\n---\nSome notes.\n\n",
    );
  });

  it("reads a note with no ## headings as an empty board", () => {
    const text = "---\nbeats: true\n---\n# Outline\n\nIdeas.\n";
    expect(parseBoard(text)).toEqual({ preamble: text, cards: [] });
  });

  it("gives a card everything up to the next ##, other headings included", () => {
    const text = "## One\n# Act\n### Beat\n- a list\n![[image.png]]\n## Two\n";
    expect(cardsOf(text)[0]?.description).toBe(
      "# Act\n### Beat\n- a list\n![[image.png]]",
    );
  });

  it("reads a bare ## as a card with no title", () => {
    expect(cardsOf("##\nText\n##\n")).toEqual([
      { title: "", description: "Text", color: "sky" },
      { title: "", description: "", color: "sky" },
    ]);
  });

  it.each([
    ["```\n## Not a card\n```"],
    ["~~~~\n## Not a card\n~~~~"],
    ["%%\n## Not a card\n%%"],
    ["%% a comment that\n## Not a card\nends here %%"],
  ])("doesn't read a heading inside %j as a card", (block) => {
    const text = `## Card\n${block}\n`;
    expect(cardsOf(text)).toEqual([
      { title: "Card", description: block, color: "sky" },
    ]);
  });

  it("doesn't read a heading in the frontmatter as a card", () => {
    expect(cardsOf("---\nbeats: true\n## x: y\n---\n")).toEqual([]);
  });

  it("reads a heading after a one-line comment", () => {
    expect(cardsOf("%% note %%\n## Card\n")).toHaveLength(1);
  });

  it("ignores %% inside inline code", () => {
    expect(cardsOf("## One\n`%%`\n## Two\n")).toHaveLength(2);
  });

  it.each([
    ["## Title %%orange%%", "Title", "orange"],
    ["## Title %%Purple%%", "Title", "purple"],
    ["## %%green%%", "", "green"],
    ["## Title %%sky%%", "Title", "sky"],
    ["## Title %%red%%", "Title %%red%%", "sky"],
    ["## Title%%orange%%", "Title%%orange%%", "sky"],
    ["##   Spaced title   ", "Spaced title", "sky"],
  ])("reads %j as title %j in %s", (heading, title, color) => {
    expect(cardsOf(`${heading}\n`)).toEqual([
      { title, description: "", color },
    ]);
  });

  it.each(["#", "###", "##x", "    ## indented code"])(
    "doesn't read %j as a card",
    (line) => {
      expect(cardsOf(`${line}\n`)).toEqual([]);
    },
  );

  it("reads Windows line endings", () => {
    expect(cardsOf("## One\r\n\r\nText\r\n## Two\r\n")).toEqual([
      { title: "One", description: "Text", color: "sky" },
      { title: "Two", description: "", color: "sky" },
    ]);
  });
});

describe("writeBoard", () => {
  it.each([
    ["the sample note", NOTE],
    ["an empty note", ""],
    ["only frontmatter, no final newline", "---\nbeats: true\n---"],
    ["no final newline", "## One\n\nText"],
    ["headings without blank lines", "## A\nOne\n## B\nTwo\n"],
    ["extra blank lines and spaces", "##  A  \n\n\n  Text  \n\n\n\n## B ##\n"],
    ["Windows line endings", "## One\r\n\r\nText\r\n"],
    ["fences and comments", "## A\n```\n## x\n```\n%%\n## y\n%%\n"],
  ])("writes %s back exactly as it was", (_name, text) => {
    expect(writeBoard(parseBoard(text))).toBe(text);
  });

  it("writes random notes back exactly as they were", () => {
    const random = seededRandom(7);
    const pieces = [
      "## Card",
      "##",
      "## Colored %%yellow%%",
      "text",
      "",
      "   ",
      "```",
      "%%",
      "# Act",
      "---",
      "beats: true",
      "`%%`",
    ];
    for (let run = 0; run < 500; run++) {
      const lines = Array.from(
        { length: Math.floor(random() * 12) },
        () => pieces[Math.floor(random() * pieces.length)] ?? "",
      );
      const text = lines.join(random() < 0.5 ? "\n" : "\r\n");
      expect(writeBoard(parseBoard(text))).toBe(text);
    }
  });

  it("moves a card with all of its text", () => {
    const text = "## A\nOne\n\n## B\nTwo\n";
    expect(edited(text, (cards) => cards.reverse())).toBe(
      "## B\nTwo\n## A\nOne\n\n",
    );
  });

  it("ends a moved last card's text before the next card", () => {
    const text = "## A\n\n## B\nNo final newline";
    expect(edited(text, (cards) => cards.reverse())).toBe(
      "## B\nNo final newline\n## A\n\n",
    );
  });

  it("starts the first card on a new line after a preamble with no final newline", () => {
    const text = "---\nbeats: true\n---";
    expect(
      edited(text, () => [{ title: "New", description: "", color: "sky" }]),
    ).toBe("---\nbeats: true\n---\n## New\n\n");
  });

  it("writes an edited card in the usual form, keeping the others as they were", () => {
    const text = "##   A  \nOne\n##  B\nTwo\n";
    expect(
      edited(text, (cards) =>
        cards.map((card, i) =>
          i === 0 ? { ...card, description: "Changed" } : card,
        ),
      ),
    ).toBe("## A\n\nChanged\n\n##  B\nTwo\n");
  });

  it.each([
    [{ title: "Beat", color: "sky" }, "## Beat"],
    [{ title: "Beat", color: "orange" }, "## Beat %%orange%%"],
    [{ title: "", color: "sky" }, "##"],
    [{ title: "", color: "purple" }, "## %%purple%%"],
  ] as const)("writes %j as %j", (card, heading) => {
    expect(
      writeBoard({ preamble: "", cards: [{ ...card, description: "" }] }),
    ).toBe(`${heading}\n\n`);
  });

  it("writes a new card's description after a blank line", () => {
    expect(
      writeBoard({
        preamble: "",
        cards: [
          { title: "Beat", description: "Line one\nLine two", color: "sky" },
        ],
      }),
    ).toBe("## Beat\n\nLine one\nLine two\n\n");
  });
});

describe("normalizeBoard", () => {
  it("splits a card where its description gets a ## line", () => {
    const board = normalizeBoard({
      preamble: "",
      cards: [
        {
          title: "One",
          description: "First\n## Two %%green%%\nSecond",
          color: "sky",
        },
      ],
    });
    expect(board.cards.map(({ title, color }) => [title, color])).toEqual([
      ["One", "sky"],
      ["Two", "green"],
    ]);
    expect(board.cards[1]?.description).toBe("Second");
  });

  it("leaves a ## line inside a code block alone", () => {
    const description = "```\n## code\n```";
    const board = normalizeBoard({
      preamble: "",
      cards: [{ title: "One", description, color: "sky" }],
    });
    expect(board.cards).toHaveLength(1);
  });
});

describe("normalizeBoard with an open preamble", () => {
  it.each([
    ["a comment", "%% draft\n"],
    ["a code fence", "```\n"],
  ])(
    "keeps a new card's text in the preamble when it leaves %s open",
    (_name, open) => {
      const preamble = `---\nbeats: true\n---\n${open}`;
      const board = normalizeBoard({
        preamble,
        cards: [{ title: "Opening", description: "", color: "sky" }],
      });
      expect(board.cards).toEqual([]);
      expect(board.preamble).toBe(`${preamble}## Opening\n\n`);
    },
  );
});

describe("cardHeadings", () => {
  it("gives each card heading's line and color", () => {
    expect(
      cardHeadings([
        "---",
        "beats: true",
        "---",
        "## A %%yellow%%",
        "text",
        "## B",
      ]),
    ).toEqual([
      { line: 3, color: "yellow" },
      { line: 5, color: "sky" },
    ]);
  });
});

describe("singleLineTitle", () => {
  it("joins pasted lines with a space", () => {
    expect(singleLineTitle("One\nTwo \r\n Three")).toBe("One Two Three");
  });
});
