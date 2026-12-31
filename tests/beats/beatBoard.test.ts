// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeatBoard } from "../../src/beats/beatBoard";
import type { BeatBoardOptions } from "../../src/beats/beatBoard";
import { isCard, parseBoard, writeBoard } from "../../src/beats/boardText";
import type { Board, Card } from "../../src/beats/boardText";
import {
  MARGIN,
  cardBox,
  clamp,
  layoutFor,
} from "../../src/beats/columnLayout";
import type { CardShape } from "../../src/beats/columnLayout";

const SAMPLE: Card[] = [
  { title: "One", description: "First beat", color: "sky" },
  { title: "Two", description: "", color: "orange" },
  { title: "Three", description: "", color: "sky" },
];

const EMPTY: Card = { title: "", description: "", color: "sky" };

function boardOf(cards: readonly Card[], preamble = ""): Board {
  return { preamble, items: cards };
}

function cards(...counts: number[]): CardShape[][] {
  return counts.map((count) => Array.from({ length: count }, () => "card"));
}

let container: HTMLElement;
let board: BeatBoard;
let onChange: ReturnType<typeof vi.fn<() => void>>;
let onCardSize: ReturnType<typeof vi.fn<BeatBoardOptions["onCardSize"]>>;
let confirmDelete: ReturnType<typeof vi.fn<BeatBoardOptions["confirmDelete"]>>;
let onDelete: ReturnType<typeof vi.fn<BeatBoardOptions["onDelete"]>>;
let withdrawUndo: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  showPaneAt(1000);
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  onChange = vi.fn<() => void>();
  onCardSize = vi.fn<BeatBoardOptions["onCardSize"]>();
  confirmDelete = vi.fn<BeatBoardOptions["confirmDelete"]>((_, onAnswer) => {
    onAnswer(true);
  });
  withdrawUndo = vi.fn<() => void>();
  onDelete = vi.fn<BeatBoardOptions["onDelete"]>(() => withdrawUndo);
  board = new BeatBoard(container, {
    onChange,
    confirmDelete,
    onDelete,
    onCardSize,
    mobile: false,
  });
  board.show(boardOf(SAMPLE));
});

afterEach(() => {
  board.destroy();
  vi.restoreAllMocks();
});

function showPaneAt(width: number): void {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
}

function cardElements(): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(".fn-card")];
}

function cardElement(title: string): HTMLElement {
  const card = cardElements().find(
    (element) =>
      element.querySelector<HTMLTextAreaElement>(".fn-card-title")?.value ===
      title,
  );
  if (!card) throw new Error(`No card titled ${title}`);
  return card;
}

function boardElement(): Element {
  return container.querySelector(".fn-board") ?? container;
}

function boardCards(): Card[] {
  return board.contents().items.filter(isCard);
}

function titles(): string[] {
  return boardCards().map((card) => card.title);
}

function scrollerOfHeight(height: number): HTMLElement {
  const scroller = container.querySelector<HTMLElement>(".fn-board-scroller");
  if (!scroller) throw new Error("No scroller");
  Object.defineProperty(scroller, "clientHeight", { value: height });
  return scroller;
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, ...init }),
  );
}

function click(target: Element): void {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

function type(area: HTMLTextAreaElement, value: string): void {
  area.value = value;
  area.dispatchEvent(new Event("input", { bubbles: true }));
}

function field(card: Element, name: "title" | "description") {
  const area = card.querySelector<HTMLTextAreaElement>(`.fn-card-${name}`);
  if (!area) throw new Error(`No ${name}`);
  return area;
}

function startTyping(
  card: HTMLElement,
  name: "title" | "description" = "title",
): void {
  click(card);
  if (name === "description") press(card, "f");
  const pencil = card.querySelector(".fn-card-edit");
  if (!pencil) throw new Error("No edit button");
  click(pencil);
}

function spots(): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(".fn-spot")];
}

function fillOf(spot: Element | undefined): HTMLElement {
  const fill = spot?.querySelector<HTMLElement>(".fn-spot-fill");
  if (!fill) throw new Error("No empty spot");
  return fill;
}

function selectCard(title: string): HTMLElement {
  const card = cardElement(title);
  card.focus();
  return card;
}

describe("BeatBoard", () => {
  it("shows a card for each beat, in order, with its color", () => {
    expect(cardElements().map((card) => field(card, "title").value)).toEqual([
      "One",
      "Two",
      "Three",
    ]);
    expect(field(cardElement("One"), "description").value).toBe("First beat");
    expect(cardElement("Two").dataset.fnCardColor).toBe("orange");
  });

  it("names each card by its title, color, and back for screen readers", () => {
    const label = (card: Element) => card.getAttribute("aria-label");
    expect(cardElements().map(label)).toEqual([
      "One, sky, has a description",
      "Two, orange",
      "Three, sky",
    ]);
    const card = cardElement("One");
    startTyping(card);
    type(field(card, "title"), " ");
    type(field(card, "description"), "");
    expect(label(card)).toBe("Untitled card, sky");
    press(selectCard("Two"), "3");
    expect(label(cardElement("Two"))).toBe("Two, green");
  });

  it("doesn't save anything when a board is shown", () => {
    expect(onChange).not.toHaveBeenCalled();
  });

  it("starts an empty board as a 4 by 4 grid of empty spots, writing nothing", () => {
    board.show(boardOf([]));
    expect([0, 1, 2, 3, 4].map((i) => spotsIn(i).length)).toEqual([
      4, 4, 4, 4, 0,
    ]);
    expect(writeBoard(board.contents())).toBe("");
    click(fillOf(spots()[0]));
    expect(titles()).toEqual([""]);
    expect(board.isTyping).toBe(true);
  });

  describe("typing", () => {
    it("starts with one click and saves each change", () => {
      const card = cardElement("One");
      startTyping(card);
      expect(board.isTyping).toBe(true);
      expect(document.activeElement).toBe(field(card, "title"));
      type(field(card, "title"), "One!");
      expect(titles()[0]).toBe("One!");
      expect(onChange).toHaveBeenCalled();
    });

    it("stops on Escape, leaving the card selected, as one undo step", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "O");
      type(field(card, "title"), "On");
      press(field(card, "title"), "Escape");
      expect(board.isTyping).toBe(false);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.canUndo).toBe(false);
    });

    it.each(["title", "description"] as const)(
      "stops on Enter in the %s, leaving the card selected",
      (name) => {
        const card = cardElement("Two");
        startTyping(card, name);
        type(field(card, name), "Typed");
        press(field(card, name), "Enter");
        expect(board.isTyping).toBe(false);
        expect(card.classList.contains("fn-card-selected")).toBe(true);
        expect(boardCards()[1]?.[name]).toBe("Typed");
      },
    );

    it("adds a line to the description on Cmd/Ctrl+Enter", () => {
      const card = cardElement("Two");
      startTyping(card, "description");
      const description = field(card, "description");
      type(description, "First");
      description.setSelectionRange(5, 5);
      press(description, "Enter", { metaKey: true });
      expect(board.isTyping).toBe(true);
      expect(boardCards()[1]?.description).toBe("First\n");
    });

    it("leaves Shift+Enter to the description, for a new line", () => {
      const card = cardElement("Two");
      startTyping(card, "description");
      const enter = new KeyboardEvent("keydown", {
        key: "Enter",
        shiftKey: true,
        bubbles: true,
        cancelable: true,
      });
      field(card, "description").dispatchEvent(enter);
      expect(enter.defaultPrevented).toBe(false);
      expect(board.isTyping).toBe(true);
    });

    it("shows no tooltip with the title on hover", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "A long title that runs past the card");
      expect(card.querySelector("[title]")).toBeNull();
    });

    it("keeps a pasted title on one line", () => {
      const card = cardElement("One");
      startTyping(card);
      const title = field(card, "title");
      title.setSelectionRange(0, title.value.length);
      const paste = new Event("paste", { bubbles: true, cancelable: true });
      Object.assign(paste, {
        clipboardData: { getData: () => "Line\nbreak" },
      });
      title.dispatchEvent(paste);
      expect(paste.defaultPrevented).toBe(true);
      expect(titles()[0]).toBe("Line break");
    });

    it("splits a card at a typed ## line once typing stops", () => {
      const card = cardElement("Three");
      startTyping(card, "description");
      type(field(card, "description"), "Before\n## Four\nAfter");
      press(field(card, "description"), "Escape");
      expect(titles()).toEqual(["One", "Two", "Three", "Four"]);
      expect(boardCards()[3]?.description).toBe("After");
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });
  });

  describe("adding", () => {
    it("adds an empty card in the selected one's color after it, typing its title", () => {
      press(selectCard("Two"), "n");
      expect(titles()).toEqual(["One", "Two", "", "Three"]);
      expect(boardCards()[2]?.color).toBe("orange");
      const added = cardElements()[2];
      if (!added) throw new Error("No new card");
      expect(document.activeElement).toBe(field(added, "title"));
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("adds a card below with the toolbar's plus, keeping what was typed", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two!");
      click(card.querySelector(".fn-card-add-card") ?? card);
      expect(boardCards().map(({ title, color }) => [title, color])).toEqual([
        ["One", "sky"],
        ["Two!", "orange"],
        ["", "orange"],
        ["Three", "sky"],
      ]);
      const added = cardElements()[2];
      if (!added) throw new Error("No new card");
      expect(document.activeElement).toBe(field(added, "title"));
    });

    it("adds at the end with + when no card is selected", () => {
      const add = container.querySelector(".fn-board-add");
      if (!add) throw new Error("No add button");
      click(add);
      expect(titles()).toEqual(["One", "Two", "Three", ""]);
      expect(boardCards()[3]?.color).toBe("sky");
      click(add);
      expect(titles()).toEqual(["One", "Two", "Three", ""]);
      expect(board.isTyping).toBe(true);
    });

    describe("on a phone", () => {
      beforeEach(() => {
        board.destroy();
        container.replaceChildren();
        board = new BeatBoard(container, {
          onChange,
          confirmDelete,
          onDelete,
          onCardSize,
          mobile: true,
        });
        board.show(boardOf(SAMPLE));
      });

      it("leaves Enter in the description as a new line", () => {
        const card = cardElement("Two");
        startTyping(card, "description");
        const enter = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        field(card, "description").dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(false);
        expect(board.isTyping).toBe(true);
      });

      it("stops typing on Enter in the title, leaving the card selected", () => {
        const card = cardElement("Two");
        startTyping(card);
        press(field(card, "title"), "Enter");
        expect(board.isTyping).toBe(false);
        expect(document.activeElement).toBe(card);
        expect(card.classList.contains("fn-card-selected")).toBe(true);
      });
    });
  });

  describe("redo", () => {
    it("puts back what undo took away", () => {
      press(selectCard("Two"), "Delete");
      press(selectCard("Three"), "2");
      board.undo();
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
      board.redo();
      expect(titles()).toEqual(["One", "Three"]);
      board.redo();
      expect(boardCards()[1]?.color).toBe("orange");
      onChange.mockClear();
      board.redo();
      expect(onChange).not.toHaveBeenCalled();
    });

    it("forgets what was undone once the board changes", () => {
      press(selectCard("Two"), "Delete");
      board.undo();
      press(selectCard("Three"), "Delete");
      board.redo();
      expect(titles()).toEqual(["One", "Two"]);
    });

    it("forgets what was undone when the note changes elsewhere", () => {
      press(selectCard("Two"), "Delete");
      board.undo();
      board.show(boardOf([...SAMPLE, { ...EMPTY, title: "Synced" }]));
      board.redo();
      expect(titles()).toEqual(["One", "Two", "Three", "Synced"]);
    });

    it("leaves redo to the text box while typing", () => {
      press(selectCard("Two"), "Delete");
      board.undo();
      startTyping(cardElement("One"));
      expect(board.redo()).toBe(false);
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });
  });

  describe("deleting", () => {
    it("deletes the selected card, closing up its column, and undo brings it back", () => {
      press(selectCard("Two"), "Delete");
      expect(titles()).toEqual(["One", "Three"]);
      expect(document.activeElement).toBe(cardElement("Three"));
      board.undo();
      expect(boardCards()).toEqual(SAMPLE);
      expect(board.canUndo).toBe(false);
    });

    it("closes a spot with the trash can on the blank card started there", () => {
      const note = "## One\n## %%gap%%\n## Two\n";
      board.load(parseBoard(note));
      click(fillOf(spots()[0]));
      const added = cardElement("");
      click(added.querySelector(".fn-card-delete") ?? container);
      expect(titles()).toEqual(["One", "Two"]);
      expect(document.activeElement).toBe(cardElement("Two"));
      expect(board.isTyping).toBe(false);
      expect(confirmDelete).not.toHaveBeenCalled();
      expect(onDelete).not.toHaveBeenCalled();
      board.undo();
      expect(writeBoard(board.contents())).toBe(note);
      expect(board.canUndo).toBe(false);
    });

    it("puts pushed cards back when a new card is left blank", () => {
      const note = "## One\n## Two\n## %%gap%%\n## Three\n";
      board.load(parseBoard(note));
      press(selectCard("One"), "n");
      expect(titles()).toEqual(["One", "", "Two", "", "Three"]);
      press(document.activeElement ?? container, "Escape");
      expect(writeBoard(board.contents())).toBe(note);
      expect(document.activeElement).toBe(cardElement("One"));
      expect(board.canUndo).toBe(false);
    });

    it("takes away a new blank card at the end with its trash can", () => {
      press(selectCard("Three"), "n");
      const added = cardElements()[3] ?? container;
      click(added.querySelector(".fn-card-delete") ?? container);
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(document.activeElement).toBe(cardElement("Three"));
    });

    it("offers an undo for the delete, so phones can bring a card back", () => {
      press(selectCard("Two"), "Delete");
      expect(onDelete).toHaveBeenCalledWith("“Two”", expect.any(Function));
      onDelete.mock.calls[0]?.[1]();
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });

    it("ignores the delete's undo once something else has changed", () => {
      press(selectCard("Two"), "Delete");
      press(selectCard("Three"), "2");
      onDelete.mock.calls[0]?.[1]();
      expect(titles()).toEqual(["One", "Three"]);
      expect(boardCards()[1]?.color).toBe("orange");
    });

    it("takes the undo offer away once it can't work", () => {
      press(selectCard("Two"), "Delete");
      expect(withdrawUndo).not.toHaveBeenCalled();
      board.show(boardOf(boardCards(), "Stamped\n"));
      expect(withdrawUndo).not.toHaveBeenCalled();
      press(selectCard("Three"), "2");
      expect(withdrawUndo).toHaveBeenCalledTimes(1);
      press(selectCard("Three"), "Delete");
      board.show(boardOf([{ ...EMPTY, title: "Elsewhere" }]));
      expect(withdrawUndo).toHaveBeenCalledTimes(2);
    });

    describe("asking first", () => {
      function answerLater(): (confirmed: boolean) => void {
        let answer: ((confirmed: boolean) => void) | null = null;
        confirmDelete.mockImplementation((_, onAnswer) => {
          answer = onAnswer;
        });
        return (confirmed) => {
          if (!answer) throw new Error("Not asked");
          answer(confirmed);
        };
      }

      it("deletes a card only once that's confirmed", () => {
        const answer = answerLater();
        press(selectCard("Two"), "Delete");
        expect(confirmDelete).toHaveBeenCalledWith(
          "“Two”",
          expect.any(Function),
        );
        expect(titles()).toEqual(["One", "Two", "Three"]);
        answer(true);
        expect(titles()).toEqual(["One", "Three"]);
      });

      it("keeps the card, selected, when that's cancelled", () => {
        const answer = answerLater();
        press(selectCard("Two"), "Delete");
        cardElement("Two").blur();
        answer(false);
        expect(titles()).toEqual(["One", "Two", "Three"]);
        expect(document.activeElement).toBe(cardElement("Two"));
        expect(onDelete).not.toHaveBeenCalled();
      });

      it("deletes nothing when the note changed while it was asking", () => {
        const answer = answerLater();
        press(selectCard("Two"), "Delete");
        board.show(boardOf([{ ...EMPTY, title: "Other" }]));
        answer(true);
        expect(titles()).toEqual(["Other"]);
      });

      it("doesn't ask about blank cards or empty spots", () => {
        board.load(parseBoard("##\n## %%gap%%\n## One\n"));
        const deleteFirst = (item: HTMLElement) => {
          item.focus();
          press(item, "Delete");
        };
        deleteFirst(cardElement(""));
        deleteFirst(fillOf(spots()[0]));
        expect(writeBoard(board.contents())).toBe("## One\n");
        expect(confirmDelete).not.toHaveBeenCalled();
      });
    });

    it("deletes with the trash can", () => {
      const card = selectCard("One");
      const trash = card.querySelector(".fn-card-delete");
      if (!trash) throw new Error("No trash can");
      click(trash);
      expect(titles()).toEqual(["Two", "Three"]);
    });
  });

  describe("colors", () => {
    it("colors the selected card with 1 to 5", () => {
      press(selectCard("One"), "5");
      expect(boardCards()[0]?.color).toBe("purple");
      expect(cardElement("One").dataset.fnCardColor).toBe("purple");
    });

    it("colors from the palette while typing, as its own undo step", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "Changed");
      const green = card.querySelector(
        '.fn-card-swatch[data-fn-card-color="green"]',
      );
      if (!green) throw new Error("No green swatch");
      click(green);
      expect(boardCards()[0]?.color).toBe("green");
      expect(board.isTyping).toBe(true);
      expect(board.undo()).toBe(false);
      press(field(card, "title"), "Escape");
      board.undo();
      expect(boardCards()[0]).toMatchObject({
        title: "Changed",
        color: "sky",
      });
      board.undo();
      expect(boardCards()[0]?.title).toBe("One");
    });

    it("does nothing when the card already has the color", () => {
      press(selectCard("Two"), "2");
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });
  });

  describe("moving with the keyboard", () => {
    it("scrolls a selected card into view, never past its top", () => {
      const scroller = scrollerOfHeight(200);
      press(selectCard("Two"), "ArrowDown");
      const third = cardBox(layoutFor(1000, cards(3)), {
        column: 0,
        index: 2,
      });
      expect(scroller.scrollTop).toBe(third.y - MARGIN);
    });

    it("selects the next card with an arrow", () => {
      press(selectCard("One"), "ArrowDown");
      expect(document.activeElement).toBe(cardElement("Two"));
    });

    it("moves the selected card with Alt and an arrow", () => {
      const one = selectCard("One");
      press(one, "ArrowDown", { altKey: true });
      expect(titles()).toEqual(["Two", "One", "Three"]);
      expect(cardElements()[1]).toBe(one);
      expect(document.activeElement).toBe(one);
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });

    it("stops at the column's ends", () => {
      press(selectCard("One"), "ArrowUp", { altKey: true });
      press(selectCard("Three"), "ArrowDown", { altKey: true });
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.canUndo).toBe(false);
    });
  });

  describe("columns", () => {
    const COLUMNS = "## Loose\n# Act One\n## A\n## B\n# Act Two\n## C\n";

    beforeEach(() => {
      board.load(parseBoard(COLUMNS));
    });

    const text = () => writeBoard(board.contents());
    const typeTitle = (title: string) => {
      const area = document.activeElement as HTMLTextAreaElement;
      type(area, title);
      press(area, "Escape");
    };

    it("shows nothing but cards and empty spots, one column past the last", () => {
      expect([0, 1, 2, 3].map((i) => spotsIn(i).length)).toEqual([3, 2, 3, 4]);
      expect(spots()).toHaveLength(12);
      expect(container.textContent).not.toContain("Act One");
      expect(onChange).not.toHaveBeenCalled();
    });

    it("grows by a column when a card is added in the empty one, in its row", () => {
      click(fillOf(spotsIn(3)[1]));
      typeTitle("New");
      expect(text()).toBe(`${COLUMNS}#\n\n## %%gap%%\n\n## New\n\n`);
      expect(spotsIn(4)).toHaveLength(4);
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("leaves no column behind when its first card is left blank", () => {
      click(fillOf(spotsIn(3)[0]));
      press(document.activeElement ?? container, "Escape");
      expect(text()).toBe(COLUMNS);
      expect(board.canUndo).toBe(false);
    });

    it("builds a grid of any shape", () => {
      board.load(parseBoard(""));
      for (let column = 0; column < 3; column++) {
        for (let row = 0; row < 3; row++) {
          click(fillOf(spots().find(at(column, row))));
          typeTitle(`${String(column)}${String(row)}`);
        }
      }
      expect(titles()).toEqual([
        "00",
        "01",
        "02",
        "10",
        "11",
        "12",
        "20",
        "21",
        "22",
      ]);
      expect(spots()).toHaveLength(3 + 4);
    });

    function at(column: number, row: number) {
      return ({ style }: HTMLElement) =>
        style.left === `${String(20 + column * 320)}px` &&
        style.top === `${String(20 + row * 200)}px`;
    }

    it("starts a card in a new column after the selected card's with Shift+N", () => {
      press(selectCard("A"), "N", { shiftKey: true });
      typeTitle("New");
      expect(text()).toBe(
        COLUMNS.replace("# Act Two", "#\n\n## New\n\n# Act Two"),
      );
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("goes back to the column before when a Shift+N card is left blank", () => {
      press(selectCard("B"), "N", { shiftKey: true });
      press(document.activeElement ?? container, "Escape");
      expect(text()).toBe(COLUMNS);
      expect(document.activeElement).toBe(cardElement("B"));
    });

    it("starts the first card with Shift+N on an empty board", () => {
      board.load(parseBoard(""));
      press(boardElement(), "N", { shiftKey: true });
      typeTitle("First");
      expect(text()).toBe("## First\n\n");
    });

    it("keeps a column in place when its last card is deleted", () => {
      board.load(parseBoard("## A\n#\n## B\n#\n## C\n"));
      press(selectCard("B"), "Delete");
      expect(text()).toBe("## A\n#\n#\n## C\n");
      expect(document.activeElement).toBe(boardElement());
      expect(xOf("C")).toBe(660);
      press(selectCard("A"), "Delete");
      expect(text()).toBe("#\n\n#\n#\n## C\n");
      expect(xOf("C")).toBe(660);
      board.undo();
      board.undo();
      expect(text()).toBe("## A\n#\n## B\n#\n## C\n");
    });

    it("writes no empty columns at the end, but keeps ones with a name", () => {
      board.load(parseBoard("## A\n#\n#\n## B\n"));
      press(selectCard("B"), "Delete");
      expect(text()).toBe("## A\n");
      board.load(parseBoard(COLUMNS));
      press(selectCard("C"), "Delete");
      expect(text()).toBe(COLUMNS.replace("## C\n", ""));
    });

    it("skips columns when a card is added further right", () => {
      board.load(parseBoard(""));
      click(fillOf(spotsIn(2)[1]));
      typeTitle("Far");
      expect(text()).toBe("#\n\n#\n\n#\n\n## %%gap%%\n\n## Far\n\n");
      expect(xOf("Far")).toBe(660);
      press(cardElement("Far"), "Delete");
      expect(text()).toBe("");
    });

    const xOf = (title: string) =>
      Number(/\((\d+)px/.exec(cardElement(title).style.transform)?.[1] ?? NaN);

    describe("closing empty ones", () => {
      const WITH_EMPTY = "## A\n#\n#\n## C\n";
      const closers = () =>
        [
          ...container.querySelectorAll<HTMLElement>(".fn-spot-close-column"),
        ].map((button) => button.parentElement?.style.left);
      const closeColumn = () => {
        click(container.querySelector(".fn-spot-close-column") ?? container);
      };

      it("closes one from any of its spots, as one undo step", () => {
        board.load(parseBoard(WITH_EMPTY));
        expect(closers()).toEqual(["340px", "340px", "340px", "340px"]);
        const buttons = [
          ...container.querySelectorAll<HTMLElement>(".fn-spot-close-column"),
        ];
        expect(buttons.map(({ tabIndex }) => tabIndex)).toEqual([
          0, -1, -1, -1,
        ]);
        click(buttons[2] ?? container);
        expect(text()).toBe("## A\n#\n## C\n");
        expect(xOf("C")).toBe(340);
        expect(closers()).toEqual([]);
        expect(document.activeElement).toBe(boardElement());
        board.undo();
        expect(text()).toBe(WITH_EMPTY);
      });

      it("closes the first column once it's empty", () => {
        board.load(parseBoard("## A\n#\n## B\n"));
        press(selectCard("A"), "Delete");
        closeColumn();
        expect(text()).toBe("#\n## B\n");
        expect(xOf("B")).toBe(20);
      });

      it("offers no closing where text would be lost, or on a phone's list", () => {
        board.load(parseBoard("## A\n#\nHidden\n#\n## C\n"));
        expect(closers()).toEqual([]);
        board.load(parseBoard("## A\n# Two\n#\n## C\n"));
        expect(closers()).toEqual([]);
        showPaneAt(390);
        board.load(parseBoard(WITH_EMPTY));
        expect(closers()).toEqual([]);
      });
    });

    it("keeps an emptied column whose hidden text would be lost", () => {
      const note = "# One\nHidden\n## A\n# Two\n## B\n";
      board.load(parseBoard(note));
      press(selectCard("A"), "Delete");
      expect(text()).toBe("# One\nHidden\n# Two\n## B\n");
    });

    it("leaves a column alone that was already empty", () => {
      board.load(parseBoard("# One\n# Two\n## A\n## B\n"));
      press(selectCard("A"), "Delete");
      expect(text()).toBe("# One\n# Two\n## B\n");
      click(fillOf(spotsIn(0)[0]));
      typeTitle("New");
      expect(text()).toBe("# One\n## New\n\n# Two\n## B\n");
    });

    it("selects the first card with an arrow when none is selected", () => {
      press(boardElement(), "ArrowDown");
      expect(document.activeElement).toBe(cardElement("Loose"));
      board.load(parseBoard(""));
      board.focus();
      press(boardElement(), "ArrowDown");
      expect(document.activeElement).toBe(boardElement());
    });

    it("selects across columns with Left and Right", () => {
      press(selectCard("B"), "ArrowRight");
      expect(document.activeElement).toBe(cardElement("C"));
      press(cardElement("C"), "ArrowLeft");
      expect(document.activeElement).toBe(cardElement("A"));
      press(cardElement("A"), "ArrowUp");
      expect(document.activeElement).toBe(cardElement("A"));
    });

    it("moves a card into the next column with Alt+Right, leaving no gap", () => {
      press(selectCard("B"), "ArrowRight", { altKey: true });
      expect(titles()).toEqual(["Loose", "A", "C", "B"]);
      expect(document.activeElement).toBe(cardElement("B"));
      press(cardElement("B"), "ArrowRight", { altKey: true });
      expect(text()).toBe(`${COLUMNS.replace("## B\n", "")}#\n\n## B\n`);
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("selects the card that moves up after a delete, else the one above", () => {
      press(selectCard("B"), "Delete");
      expect(document.activeElement).toBe(cardElement("A"));
      board.undo();
      press(selectCard("A"), "Delete");
      expect(document.activeElement).toBe(cardElement("B"));
    });

    it("gives a card in an empty spot the selected card's color, only in its column", () => {
      const colored = COLUMNS.replace("## A", "## A %%purple%%");
      board.load(parseBoard(colored));
      selectCard("A");
      click(fillOf(spotsIn(1)[0]));
      expect(boardCards()[3]?.color).toBe("purple");
      board.load(parseBoard(colored));
      selectCard("A");
      click(fillOf(spotsIn(2)[0]));
      expect(boardCards()[4]?.color).toBe("sky");
    });

    it("scrolls sideways to a card selected in a column out of view", () => {
      press(selectCard("B"), "ArrowRight");
      const scroller = container.querySelector(".fn-board-scroller");
      expect(scroller?.scrollLeft).toBe(0);
      showPaneAt(700);
      press(cardElement("C"), "ArrowLeft");
      press(cardElement("A"), "ArrowRight");
      expect(scroller?.scrollLeft).toBe(280);
    });

    it("runs straight through in a phone's width, a thin spot after each column", () => {
      showPaneAt(390);
      board.load(parseBoard(COLUMNS));
      const top = (title: string) =>
        /, (\d+)px/.exec(cardElement(title).style.transform)?.[1];
      expect(["Loose", "A", "B", "C"].map(top)).toEqual([
        "16",
        "240",
        "400",
        "624",
      ]);
      expect(spots().map(({ style }) => style.height)).toEqual([
        "44px",
        "44px",
        "44px",
      ]);
    });

    describe("dragging", () => {
      function point(
        type: string,
        target: EventTarget,
        x: number,
        y = 0,
      ): void {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            buttons: type === "pointerup" ? 0 : 1,
            pointerId: 1,
            clientX: x,
            clientY: y,
          }),
        );
      }

      function drag(title: string, ...stops: [number, number][]): void {
        point("pointerdown", cardElement(title), 0);
        for (const [x, y] of stops) point("pointermove", document, x, y);
      }

      it("puts a card where it's dropped in the empty column, as one undo step", () => {
        drag("A", [980, 420], [3000, 420]);
        const slot = container.querySelector<HTMLElement>(".fn-board-slot");
        expect(slot?.style.transform).toBe("translate(980px, 420px)");
        expect(text()).toBe(COLUMNS);
        point("pointerup", document, 3000, 420);
        expect(text()).toBe(
          `${COLUMNS.replace("## A\n", "")}#\n\n## %%gap%%\n\n## %%gap%%\n\n## A\n`,
        );
        board.undo();
        expect(text()).toBe(COLUMNS);
        expect(board.canUndo).toBe(false);
      });

      it("adds no column when the card is dragged back or let go with Escape", () => {
        drag("A", [980, 0], [340, 0]);
        point("pointermove", document, 980);
        press(cardElement("A"), "Escape");
        expect(text()).toBe(COLUMNS);
        expect(onChange).not.toHaveBeenCalled();
      });

      it("keeps its place in the phone's list while the card is held still", () => {
        showPaneAt(390);
        board.load(parseBoard(COLUMNS));
        const shown = () =>
          [...cardElements(), ...spots()].map(({ style }) => style.cssText);
        const card = cardElement("A");
        point("pointerdown", card, 0);
        for (let y = 10; y < 900; y += 10) {
          point("pointermove", document, 0, y);
          const before = shown();
          point("pointermove", document, 0, y);
          expect(shown()).toEqual(before);
        }
      });

      it("shows no more columns as a card is dragged along, so the board can't run away", () => {
        const width = () => (boardElement() as HTMLElement).style.width;
        const before = width();
        drag("A", [3000, 0], [5000, 0]);
        expect(width()).toBe(before);
      });

      it("puts a lone card in any row of its own column", () => {
        board.load(parseBoard("## A\n"));
        drag("A", [0, 200]);
        const slot = container.querySelector<HTMLElement>(".fn-board-slot");
        expect(slot?.style.transform).toBe("translate(20px, 220px)");
        point("pointerup", document, 0, 200);
        expect(text()).toBe("## %%gap%%\n\n## A\n");
      });

      it("puts a lone card in any column, wherever it was", () => {
        board.load(parseBoard("## A\n"));
        drag("A", [660, 200]);
        point("pointerup", document, 660, 200);
        expect(cardElement("A").style.transform).toBe(
          "translate(660px, 220px)",
        );
        point("pointerdown", cardElement("A"), 0);
        point("pointermove", document, 340, 0);
        point("pointerup", document, 340, 0);
        expect(cardElement("A").style.transform).toBe("translate(340px, 20px)");
        expect(text()).toBe("#\n\n#\n\n## A\n");
      });

      it("leaves the last card of a column where it is with Alt+Down", () => {
        press(selectCard("B"), "ArrowDown", { altKey: true });
        expect(text()).toBe(COLUMNS);
      });

      it("moves nothing else when a column's last card is dragged away", () => {
        drag("Loose", [340, 0]);
        point("pointerup", document, 340);
        expect(cardElement("C").style.transform).toBe("translate(660px, 20px)");
        expect(titles()).toEqual(["Loose", "A", "B", "C"]);
      });

      it("scrolls sideways while a card is held near the right edge", () => {
        const scroller = container.querySelector(".fn-board-scroller");
        if (!scroller) throw new Error("No scroller");
        vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
          new DOMRect(0, 0, 1000, 800),
        );
        drag("A", [990, 400]);
        expect(scroller.scrollLeft).toBeGreaterThan(0);
      });
    });
  });

  function spotsIn(column: number): HTMLElement[] {
    const left = `${String(20 + column * 320)}px`;
    return spots().filter(({ style }) => style.left === left);
  }

  describe("empty spots", () => {
    const text = () => writeBoard(board.contents());
    const selected = () =>
      container.querySelector(".fn-spot-selected .fn-spot-fill");

    beforeEach(() => {
      board.load(parseBoard("# A\n## One\n## Two\n# B\n"));
    });

    it("adds one below the selected card with G, selected, as one undo step", () => {
      press(selectCard("One"), "g");
      expect(text()).toBe("# A\n## One\n## %%gap%%\n\n## Two\n# B\n");
      expect(document.activeElement).toBe(selected());
      expect(selected()).not.toBeNull();
      expect(board.isTyping).toBe(false);
      board.undo();
      expect(text()).toBe("# A\n## One\n## Two\n# B\n");
    });

    it("keeps adding below with G, then N fills the selected one", () => {
      press(selectCard("One"), "g");
      press(selected() ?? container, "g");
      press(selected() ?? container, "n");
      expect(boardCards().map(({ color }) => color)).toEqual([
        "sky",
        "gap",
        "sky",
        "sky",
      ]);
      expect(board.isTyping).toBe(true);
    });

    it("adds none with G below the last card, where the column is empty anyway", () => {
      press(selectCard("Two"), "g");
      expect(board.canUndo).toBe(false);
      expect(document.activeElement).toBe(cardElement("Two"));
    });

    it("shows every column's empty spots, down to one row past the longest", () => {
      expect([spotsIn(0).length, spotsIn(1).length]).toEqual([2, 4]);
    });

    it("starts a card in the row clicked, saving the spots above it", () => {
      click(fillOf(spotsIn(1)[2]));
      const title = document.activeElement as HTMLTextAreaElement;
      type(title, "Late");
      press(title, "Escape");
      expect(text()).toBe(
        "# A\n## One\n## Two\n# B\n## %%gap%%\n\n## %%gap%%\n\n## Late\n\n",
      );
    });

    it("goes back to an empty spot, saved as before, when a new card is left blank", () => {
      const before = text();
      click(fillOf(spotsIn(1)[2]));
      onChange.mockClear();
      click(boardElement());
      expect(text()).toBe(before);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(board.canUndo).toBe(false);
    });

    it("selects the card above when a new card at the end is left blank", () => {
      press(selectCard("Two"), "n");
      press(document.activeElement ?? container, "Escape");
      expect(titles()).toEqual(["One", "Two"]);
      expect(document.activeElement).toBe(cardElement("Two"));
    });

    it("fills an empty spot below the selected card with N", () => {
      board.load(parseBoard("## One\n## Two\n## %%gap%%\n## Three\n"));
      press(selectCard("Two"), "n");
      type(document.activeElement as HTMLTextAreaElement, "New");
      expect(titles()).toEqual(["One", "Two", "New", "Three"]);
    });

    it("shows a plus only where an empty board's first card goes", () => {
      const isEmpty = () => boardElement().classList.contains("fn-board-empty");
      expect(isEmpty()).toBe(false);
      board.load(parseBoard(""));
      expect(isEmpty()).toBe(true);
      click(fillOf(spots()[0]));
      expect(isEmpty()).toBe(false);
    });

    it("reads each column down, its spots in place", () => {
      board.load(
        parseBoard("# A\n## One\n## %%gap%%\n## Two\n# B\n## Three\n"),
      );
      const order = [...container.querySelectorAll(".fn-card, .fn-spot")].map(
        (element) => (element.matches(".fn-card") ? "card" : "spot"),
      );
      expect(order.slice(0, 6)).toEqual([
        "card",
        "spot",
        "card",
        "spot",
        "card",
        "spot",
      ]);
    });

    describe("between cards", () => {
      const note = "## One\n## %%gap%%\n## Two\n";
      const gap = () => fillOf(spots()[0]);

      beforeEach(() => {
        board.load(parseBoard(note));
      });

      it("starts a card when clicked, and a double-click keeps typing", () => {
        click(gap());
        const spot = cardElement("");
        spot.dispatchEvent(
          new MouseEvent("click", { bubbles: true, detail: 2 }),
        );
        spot.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        expect(board.isTyping).toBe(true);
        expect(document.activeElement).toBe(field(spot, "title"));
      });

      it("can be closed only with a card below it", () => {
        const saved = spots().filter(({ dataset }) => dataset.id);
        expect(saved).toEqual([spots()[0]]);
      });

      it("starts a card with Enter", () => {
        gap().focus();
        press(gap(), "Enter");
        expect(board.isTyping).toBe(true);
      });

      it("closes with its up arrow, without asking or a notice", () => {
        click(spots()[0]?.querySelector(".fn-spot-close") ?? container);
        expect(text()).toBe("## One\n## Two\n");
        expect(confirmDelete).not.toHaveBeenCalled();
        expect(onDelete).not.toHaveBeenCalled();
        board.undo();
        expect(text()).toBe(note);
      });

      it("can't be colored or flipped", () => {
        gap().focus();
        press(gap(), "2");
        press(gap(), "f");
        expect(text()).toBe(note);
      });
    });
  });

  describe("card sizes", () => {
    const width = () => cardElement("One").style.width;

    it("steps through three sizes with - and =, saving nothing", () => {
      press(boardElement(), "=");
      expect(width()).toBe("460px");
      press(boardElement(), "=");
      expect(width()).toBe("460px");
      press(boardElement(), "-");
      press(boardElement(), "-");
      expect(width()).toBe("230px");
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });

    it("goes straight to a size and reports each one shown", () => {
      board.setCardSize("large");
      expect(width()).toBe("460px");
      board.setCardSize("small");
      press(boardElement(), "=");
      board.setCardSize("normal");
      expect(onCardSize.mock.calls).toEqual([["large"], ["small"], ["normal"]]);
    });

    it("reports normal while a pane is too narrow for large cards", () => {
      showPaneAt(500);
      board.show(boardOf(SAMPLE));
      board.setCardSize("large");
      expect(onCardSize).not.toHaveBeenCalled();
      expect(width()).toBe("468px");
      board.setCardSize("normal");
      showPaneAt(1000);
      board.show(boardOf(SAMPLE));
      expect(width()).toBe("300px");
    });

    it("leaves - and = to the text while typing", () => {
      const card = cardElement("One");
      startTyping(card);
      press(field(card, "title"), "=");
      expect(width()).toBe("300px");
      expect(board.isTyping).toBe(true);
    });

    it("keeps what was typed and the card selected when resized from the header", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Second");
      board.setCardSize("small");
      expect(board.isTyping).toBe(false);
      expect(titles()).toEqual(["One", "Second", "Three"]);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
    });

    describe("on a long board", () => {
      let scroller: Element;
      let scrolled: number;

      beforeEach(() => {
        board.load(
          parseBoard(Array.from({ length: 20 }, () => "## A\n").join("")),
        );
        scroller = scrollerOfHeight(800);
        scrolled = 0;
        const clamped = (top: number) => clamp(top, 0, boardHeight() - 800);
        Object.defineProperty(scroller, "scrollTop", {
          get: () => (scrolled = clamped(scrolled)),
          set: (top: number) => {
            scrolled = clamped(top);
          },
        });
      });

      function boardHeight(): number {
        return parseFloat((boardElement() as HTMLElement).style.height);
      }

      function middleOnScreen(index: number): number {
        const { style } = cardElements()[index] ?? container;
        const top = parseFloat(style.transform.split(",")[1] ?? "");
        return top + parseFloat(style.height) / 2 - scroller.scrollTop;
      }

      it("keeps the selected card where it was on screen", () => {
        cardElements()[10]?.focus();
        scroller.scrollTop = 1752;
        const before = middleOnScreen(10);
        press(boardElement(), "=");
        expect(middleOnScreen(10)).toBe(before);
        press(boardElement(), "-");
        press(boardElement(), "-");
        expect(middleOnScreen(10)).toBe(before);
      });

      it("keeps the middle card in place when the selected one is out of view", () => {
        cardElements()[0]?.focus();
        scroller.scrollTop = 1742;
        const before = middleOnScreen(10);
        press(boardElement(), "=");
        expect(middleOnScreen(10)).toBe(before);
      });

      it("stays at its start when nothing is selected", () => {
        press(boardElement(), "=");
        expect(scroller.scrollTop).toBe(0);
        press(boardElement(), "-");
        expect(scroller.scrollTop).toBe(0);
      });

      it("stays at the end when a scrolled board gets shorter", () => {
        cardElements()[19]?.focus();
        scroller.scrollTop = 5000;
        press(boardElement(), "-");
        expect(scroller.scrollTop).toBe(boardHeight() - 800);
      });
    });

    it("keeps its layout while its tab is in the background", () => {
      const { style } = boardElement() as HTMLElement;
      const shown = style.width;
      showPaneAt(0);
      board.show(boardOf([...SAMPLE, EMPTY]));
      expect(style.width).toBe(shown);
    });

    it("refits descriptions changed while the board was hidden", () => {
      let resize = (): void => undefined;
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(callback: () => void) {
            resize = callback;
          }
          readonly observe = (): void => undefined;
          readonly disconnect = (): void => undefined;
        },
      );
      board.destroy();
      container.replaceChildren();
      board = new BeatBoard(container, {
        onChange,
        confirmDelete,
        onDelete,
        onCardSize,
        mobile: false,
      });
      vi.unstubAllGlobals();
      board.show(boardOf(SAMPLE));
      board.setCardSize("small");
      const scrollHeight = vi.spyOn(
        HTMLElement.prototype,
        "scrollHeight",
        "get",
      );
      showPaneAt(0);
      scrollHeight.mockReturnValue(0);
      board.show(boardOf([{ ...EMPTY, title: "One", description: "New" }]));
      const height = () =>
        field(cardElement("One"), "description").style.height;
      expect(height()).toBe("0px");
      showPaneAt(1000);
      scrollHeight.mockReturnValue(40);
      resize();
      expect(height()).toBe("40px");
    });

    it("switches a phone between the stacked list and small columns", () => {
      showPaneAt(390);
      board.load(parseBoard("# One\n## A\n# Two\n## B\n"));
      const place = () => cardElement("B").style.transform;
      const stacked = place();
      board.toggleSmallCards();
      expect(place()).toBe("translate(270px, 20px)");
      board.toggleSmallCards();
      expect(place()).toBe(stacked);
    });

    it("goes back to normal when a note is opened, not when it changes", () => {
      press(boardElement(), "-");
      board.show(boardOf([...SAMPLE, EMPTY]));
      expect(width()).toBe("230px");
      board.load(boardOf(SAMPLE));
      expect(width()).toBe("300px");
    });
  });

  describe("dragging", () => {
    const thirdPlace = cardBox(layoutFor(1000, cards(3)), {
      column: 0,
      index: 2,
    }).y;

    function pointer(
      type: string,
      target: EventTarget,
      y: number,
      init: PointerEventInit = {},
    ): void {
      target.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          buttons: type === "pointerup" ? 0 : 1,
          pointerId: 1,
          pointerType: "mouse",
          clientX: 20,
          clientY: y,
          ...init,
        }),
      );
    }

    function startDrag(title: string): HTMLElement {
      const card = cardElement(title);
      pointer("pointerdown", card, 0);
      pointer("pointermove", document, thirdPlace);
      return card;
    }

    it("moves a card to where it's dropped and selects it", () => {
      const card = startDrag("One");
      pointer("pointerup", document, thirdPlace);
      expect(titles()).toEqual(["Two", "Three", "One"]);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
      expect(board.isTyping).toBe(false);
      expect(onChange).toHaveBeenCalledTimes(1);
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });

    it("shows where it will land in the dragged card's color", () => {
      startDrag("Two");
      const slot = container.querySelector<HTMLElement>(".fn-board-slot");
      expect(slot?.dataset.fnCardColor).toBe("orange");
    });

    it("fills an empty spot, closing up the column it left", () => {
      board.load(
        parseBoard("# A\n## One\n## Two\n# B\n## %%gap%%\n## Three\n"),
      );
      const card = cardElement("One");
      pointer("pointerdown", card, 0);
      pointer("pointermove", document, 0, { clientX: 340 });
      pointer("pointerup", document, 0, { clientX: 340 });
      expect(writeBoard(board.contents())).toBe(
        "# A\n## Two\n# B\n## One\n## Three\n",
      );
    });

    it("shows the outline where the card lands", () => {
      startDrag("Three");
      pointer("pointermove", document, 5000);
      const slot = container.querySelector<HTMLElement>(".fn-board-slot");
      expect(slot?.style.transform).toBe("translate(20px, 620px)");
    });

    it("doesn't pick up an empty spot", () => {
      board.load(parseBoard("## One\n## %%gap%%\n## Three\n"));
      pointer("pointerdown", fillOf(spots()[0]), 0);
      pointer("pointermove", document, thirdPlace);
      pointer("pointerup", document, thirdPlace);
      expect(board.canUndo).toBe(false);
    });

    it("offers no more rows as a card is dragged down, so the board can't run away", () => {
      const card = startDrag("Three");
      const height = () => (boardElement() as HTMLElement).style.height;
      const before = height();
      pointer("pointermove", document, 5000);
      expect(height()).toBe(before);
      pointer("pointerup", document, 5000);
      expect(titles()).toEqual(["One", "Two", "", "Three"]);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
    });

    it("puts the card back and saves nothing when Escape cancels", () => {
      const card = startDrag("One");
      press(card, "Escape");
      pointer("pointerup", document, thirdPlace);
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });

    it("saves the order from before the drag while it's under way", () => {
      startDrag("One");
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });

    it("doesn't resize while a card is being dragged", () => {
      const card = startDrag("One");
      board.toggleSmallCards();
      expect(card.style.width).toBe("300px");
    });

    it("ignores undo while a card is being dragged", () => {
      press(selectCard("Three"), "Delete");
      startDrag("One");
      board.undo();
      expect(titles()).toEqual(["One", "Two"]);
    });

    it("types after a click that moved only a little", () => {
      const card = cardElement("One");
      pointer("pointerdown", card, 0);
      pointer("pointermove", document, 3);
      pointer("pointerup", document, 3);
      startTyping(card);
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.isTyping).toBe(true);
    });

    it("lets go of a card whose button was released elsewhere", () => {
      const card = cardElement("One");
      pointer("pointerdown", card, 0);
      pointer("pointermove", document, thirdPlace, { buttons: 0 });
      pointer("pointermove", document, thirdPlace);
      expect(card.classList.contains("fn-card-dragging")).toBe(false);
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });

    it("doesn't scroll the board when a card is lifted or clicked", () => {
      const scroller = scrollerOfHeight(200);
      vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
        new DOMRect(-500, -500, 1000, 1000),
      );
      const card = cardElement("Three");
      pointer("pointerdown", card, 0);
      pointer("pointermove", document, 8);
      expect(card.classList.contains("fn-card-dragging")).toBe(true);
      expect(scroller.scrollTop).toBe(0);
      press(card, "Escape");
      scroller.scrollTop = 0;
      pointer("pointerdown", card, 0);
      pointer("pointerup", document, 0);
      click(card);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
      expect(scroller.scrollTop).toBe(0);
    });

    describe("on touch", () => {
      beforeEach(() => {
        vi.useFakeTimers();
      });

      afterEach(() => {
        vi.useRealTimers();
      });

      const touch = { pointerType: "touch" };

      it("lifts a card held for 220 ms", () => {
        const card = cardElement("One");
        pointer("pointerdown", card, 0, touch);
        vi.advanceTimersByTime(220);
        pointer("pointermove", document, thirdPlace, touch);
        pointer("pointerup", document, thirdPlace, touch);
        expect(titles()).toEqual(["Two", "Three", "One"]);
      });

      it("scrolls near an edge only once the held finger moves", () => {
        const scroller = scrollerOfHeight(200);
        vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
          new DOMRect(0, 0, 1000, 200),
        );
        pointer("pointerdown", cardElement("One"), 190, touch);
        vi.advanceTimersByTime(400);
        expect(scroller.scrollTop).toBe(0);
        pointer("pointermove", document, 197, touch);
        vi.advanceTimersByTime(100);
        expect(scroller.scrollTop).toBeGreaterThan(0);
      });

      it("leaves a quick swipe to scroll", () => {
        const card = cardElement("One");
        pointer("pointerdown", card, 0, touch);
        pointer("pointermove", document, 100, touch);
        vi.advanceTimersByTime(220);
        pointer("pointermove", document, thirdPlace, touch);
        pointer("pointerup", document, thirdPlace, touch);
        expect(titles()).toEqual(["One", "Two", "Three"]);
        expect(card.classList.contains("fn-card-dragging")).toBe(false);
      });
    });
  });

  describe("selecting", () => {
    it("deselects when the empty board is clicked", () => {
      const card = selectCard("One");
      const empty = container.querySelector(".fn-board");
      if (!empty) throw new Error("No board");
      click(empty);
      expect(card.classList.contains("fn-card-selected")).toBe(false);
    });

    it("stops typing when focus leaves the card", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "Changed");
      field(card, "title").blur();
      expect(board.isTyping).toBe(false);
      expect(board.canUndo).toBe(true);
    });

    it("switches between title and description with Tab", () => {
      const card = cardElement("One");
      startTyping(card);
      press(field(card, "title"), "Tab");
      expect(document.activeElement).toBe(field(card, "description"));
      press(field(card, "description"), "Tab");
      expect(document.activeElement).toBe(field(card, "title"));
    });

    it("opens the colors from the dot and closes them with Escape", () => {
      const card = selectCard("One");
      const dot = card.querySelector(".fn-card-color");
      if (!dot) throw new Error("No color dot");
      click(dot);
      expect(card.classList.contains("fn-card-picking")).toBe(true);
      press(card, "Escape");
      expect(card.classList.contains("fn-card-picking")).toBe(false);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
    });
  });

  describe("two sides", () => {
    function side(card: HTMLElement): string | undefined {
      return card.dataset.fnCardSide;
    }

    function sides(): (string | undefined)[] {
      return cardElements().map(side);
    }

    function control(card: Element, name: string): Element {
      const found = card.querySelector(`.fn-card-${name}`);
      if (!found) throw new Error(`No ${name}`);
      return found;
    }

    function flipAll(): void {
      const button = container.querySelector(".fn-board-flip-all");
      if (!button) throw new Error("No flip all button");
      click(button);
    }

    it("shows every card's front", () => {
      expect(sides()).toEqual(["front", "front", "front"]);
    });

    it("selects without typing when a card is clicked", () => {
      const card = cardElement("One");
      click(card);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
      expect(board.isTyping).toBe(false);
    });

    it("flips the selected card with F or its flip button, and back", () => {
      const card = selectCard("One");
      press(card, "f");
      expect(sides()).toEqual(["back", "front", "front"]);
      click(control(card, "flip"));
      expect(side(card)).toBe("front");
    });

    it("turns a flipped card back when it's deselected", () => {
      const card = selectCard("One");
      press(card, "f");
      press(card, "ArrowDown");
      expect(sides()).toEqual(["front", "front", "front"]);
    });

    it("types the side shown with the pencil, Enter, or a double-click", () => {
      const card = selectCard("One");
      press(card, "f");
      click(control(card, "edit"));
      expect(document.activeElement).toBe(field(card, "description"));
      click(control(card, "edit"));
      expect(board.isTyping).toBe(false);
      press(card, "Enter");
      expect(document.activeElement).toBe(field(card, "title"));
      press(field(card, "title"), "Escape");
      card.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
      expect(document.activeElement).toBe(field(card, "title"));
    });

    it("types on the side shown when Enter is pressed", () => {
      const card = selectCard("One");
      press(card, "f");
      press(card, "Enter");
      expect(document.activeElement).toBe(field(card, "description"));
    });

    it("flips to the other field with Tab or the flip button while typing", () => {
      const card = cardElement("One");
      startTyping(card);
      press(field(card, "title"), "Tab");
      expect(side(card)).toBe("back");
      expect(document.activeElement).toBe(field(card, "description"));
      click(control(card, "flip"));
      expect(side(card)).toBe("front");
      expect(document.activeElement).toBe(field(card, "title"));
    });

    it("turns the card back when typing stops, keeping it selected", () => {
      const card = cardElement("One");
      startTyping(card, "description");
      press(field(card, "description"), "Escape");
      expect(side(card)).toBe("front");
      expect(card.classList.contains("fn-card-selected")).toBe(true);
    });

    it("stops typing, keeping the card selected, when it's clicked outside the text", () => {
      const card = cardElement("One");
      startTyping(card);
      click(field(card, "title"));
      expect(board.isTyping).toBe(true);
      click(card);
      expect(board.isTyping).toBe(false);
      expect(card.classList.contains("fn-card-selected")).toBe(true);
    });

    it("keeps what was typed when flip all is clicked while typing", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "Kept");
      flipAll();
      expect(board.isTyping).toBe(false);
      expect(titles()[0]).toBe("Kept");
      expect(sides()).toEqual(["back", "back", "back"]);
    });

    it("goes back to fronts on load, even for a flipped selected card", () => {
      press(selectCard("One"), "f");
      board.load(boardOf(SAMPLE));
      expect(sides()).toEqual(["front", "front", "front"]);
    });

    it("flips all cards with Shift+F or the button, saving nothing", () => {
      press(boardElement(), "F", { shiftKey: true });
      expect(sides()).toEqual(["back", "back", "back"]);
      flipAll();
      expect(sides()).toEqual(["front", "front", "front"]);
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });

    it("starts a new card on its front, until it's deselected", () => {
      flipAll();
      press(selectCard("One"), "n");
      type(field(cardElement(""), "title"), "New");
      expect(sides()).toEqual(["back", "front", "back", "back"]);
      press(boardElement(), "Escape");
      expect(sides()).toEqual(["back", "back", "back", "back"]);
    });

    it("flips one card off the board's side at a time", () => {
      flipAll();
      const one = selectCard("One");
      press(one, "f");
      press(selectCard("Two"), "f");
      expect(sides()).toEqual(["back", "front", "back"]);
    });

    it("goes back to fronts once the last card is deleted", () => {
      board.show(boardOf(SAMPLE.slice(0, 1)));
      flipAll();
      press(selectCard("One"), "Delete");
      press(boardElement(), "n");
      expect(sides()).toEqual(["front"]);
    });

    it("starts typing when a shown field gets focus some other way", () => {
      const card = selectCard("One");
      press(card, "f");
      const description = field(card, "description");
      description.focus();
      type(description, "Read aloud");
      expect(boardCards()[0]?.description).toBe("Read aloud");
    });

    it("ignores Shift+F on an empty board", () => {
      board.show(boardOf([]));
      press(boardElement(), "F", { shiftKey: true });
      press(boardElement(), "n");
      expect(sides()).toEqual(["front"]);
    });

    it("hides the flip all button on an empty board", () => {
      const button = container.querySelector<HTMLElement>(".fn-board-flip-all");
      expect(button?.hidden).toBe(false);
      board.show(boardOf([]));
      expect(button?.hidden).toBe(true);
    });

    it("marks a front whose back has text", () => {
      expect(
        cardElement("One").classList.contains("fn-card-has-description"),
      ).toBe(true);
      expect(
        cardElement("Two").classList.contains("fn-card-has-description"),
      ).toBe(false);
    });

    it("shows a typed title on the front", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "Renamed");
      expect(control(card, "front-title").textContent).toBe("Renamed");
    });
  });

  describe("a preamble that leaves a comment open", () => {
    it("takes a new card into the preamble, and undo takes it back out", () => {
      const preamble = "%% open comment\n";
      board.show(boardOf([], preamble));
      press(boardElement(), "n");
      const card = cardElements()[0];
      if (!card) throw new Error("No new card");
      type(field(card, "title"), "Foo");
      press(field(card, "title"), "Escape");
      expect(boardCards()).toEqual([]);
      expect(writeBoard(board.contents())).toBe(`${preamble}## Foo\n\n`);
      board.undo();
      expect(writeBoard(board.contents())).toBe(`${preamble}##\n\n`);
      board.undo();
      expect(writeBoard(board.contents())).toBe(preamble);
    });
  });

  describe("loading a new version of the note", () => {
    const FROM_SYNC: Card = {
      title: "From sync",
      description: "",
      color: "sky",
    };

    it("forgets another note's undo history, even when both have no cards", () => {
      board.load(boardOf(SAMPLE.slice(0, 1)));
      press(selectCard("One"), "Delete");
      board.load(boardOf([]));
      board.undo();
      expect(titles()).toEqual([]);
    });

    it("forgets the undo history, so undo can't overwrite it", () => {
      press(selectCard("One"), "Delete");
      board.show(boardOf(SAMPLE));
      board.undo();
      expect(boardCards()).toEqual(SAMPLE);
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("drops a drag in progress without restoring the old cards", () => {
      const card = cardElement("One");
      card.dispatchEvent(
        new PointerEvent("pointerdown", {
          bubbles: true,
          buttons: 1,
          pointerId: 1,
        }),
      );
      document.dispatchEvent(
        new PointerEvent("pointermove", {
          bubbles: true,
          buttons: 1,
          pointerId: 1,
          clientY: 400,
        }),
      );
      board.show(boardOf([...SAMPLE, FROM_SYNC]));
      press(container, "Escape");
      document.dispatchEvent(new PointerEvent("pointerup", { pointerId: 1 }));
      expect(titles()).toEqual(["One", "Two", "Three", "From sync"]);
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });

    it("keeps what's being typed when the change left that card alone", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, typed");
      board.show(boardOf([...SAMPLE, FROM_SYNC]));
      expect(titles()).toEqual(["One", "Two, typed", "Three", "From sync"]);
      expect(board.isTyping).toBe(true);
      expect(field(cardElement("Two, typed"), "title").value).toBe(
        "Two, typed",
      );
    });

    it("stops typing when the change rewrote that card", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, typed");
      board.show(
        boardOf([
          ...SAMPLE.slice(0, 1),
          { ...FROM_SYNC, title: "Two, elsewhere" },
        ]),
      );
      expect(board.isTyping).toBe(false);
      expect(titles()).toEqual(["One", "Two, elsewhere"]);
      const area = field(cardElement("Two, elsewhere"), "title");
      type(area, "ignored");
      expect(titles()).toEqual(["One", "Two, elsewhere"]);
    });

    it("puts typed text back in the same card when several are identical", () => {
      const empty: Card = { title: "", description: "", color: "sky" };
      board.show(boardOf([empty, empty, empty]));
      const third = cardElements()[2];
      if (!third) throw new Error("No third card");
      startTyping(third);
      type(field(third, "title"), "Third");
      board.show(boardOf([{ ...empty, title: "Changed" }, empty, empty]));
      expect(titles()).toEqual(["Changed", "", "Third"]);
    });

    it("keeps what's being typed when the change carries the last saved version", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, saved");
      board.markSaved();
      type(field(card, "title"), "Two, saved and more");
      board.show(
        boardOf(
          [
            SAMPLE[0] ?? FROM_SYNC,
            { ...(SAMPLE[1] ?? FROM_SYNC), title: "Two, saved" },
            SAMPLE[2] ?? FROM_SYNC,
          ],
          "---\nupdated: today\n---\n",
        ),
      );
      expect(titles()).toEqual(["One", "Two, saved and more", "Three"]);
      expect(board.isTyping).toBe(true);
    });

    it("keeps typing when the saved version on disk was trimmed", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, the ");
      board.markSaved();
      type(field(card, "title"), "Two, the end");
      const onDisk = parseBoard(
        writeBoard({
          preamble: "---\nupdated: now\n---\n",
          items: boardCards(),
        }),
      );
      board.show(
        boardOf(
          SAMPLE.map((c, i) => (i === 1 ? { ...c, title: "Two, the" } : c)),
          onDisk.preamble,
        ),
      );
      expect(titles()[1]).toBe("Two, the end");
      expect(board.isTyping).toBe(true);
    });

    it("deselects when a change forces typing to stop, so keys can't act on a card", () => {
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, typed");
      board.show(
        boardOf(
          SAMPLE.map((c, i) =>
            i === 1 ? { ...c, title: "Two, elsewhere" } : c,
          ),
        ),
      );
      press(boardElement(), "Backspace");
      expect(titles()).toEqual(["One", "Two, elsewhere", "Three"]);
    });

    it("keeps undo when only the text above the cards changed", () => {
      press(selectCard("Three"), "Delete");
      board.show(boardOf(SAMPLE.slice(0, 2), "---\nupdated: now\n---\n"));
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.contents().preamble).toBe("---\nupdated: now\n---\n");
    });

    it("keeps undo when only the text above the cards changed while typing", () => {
      const stamped = "---\nupdated: now\n---\n";
      press(selectCard("Three"), "Delete");
      const card = cardElement("Two");
      startTyping(card);
      type(field(card, "title"), "Two, typed");
      board.markSaved();
      board.show(
        boardOf(
          [
            SAMPLE[0] ?? FROM_SYNC,
            { ...(SAMPLE[1] ?? FROM_SYNC), title: "Two, typed" },
          ],
          stamped,
        ),
      );
      expect(board.isTyping).toBe(true);
      press(field(cardElement("Two, typed"), "title"), "Escape");
      board.undo();
      expect(titles()).toEqual(["One", "Two"]);
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.contents().preamble).toBe(stamped);
    });

    it("keeps the elements of cards that didn't change", () => {
      const two = cardElement("Two");
      board.show(boardOf(SAMPLE.slice(1)));
      expect(cardElement("Two")).toBe(two);
    });
  });
});
