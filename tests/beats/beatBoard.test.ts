// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeatBoard } from "../../src/beats/beatBoard";
import type { BeatBoardOptions } from "../../src/beats/beatBoard";
import { isCard, parseBoard, writeBoard } from "../../src/beats/boardText";
import type { Board, Card } from "../../src/beats/boardText";
import {
  CARDS_TOP,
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
  onDelete = vi.fn<BeatBoardOptions["onDelete"]>();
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

  it("names each card by its title for screen readers", () => {
    const label = (card: Element) => card.getAttribute("aria-label");
    expect(cardElements().map(label)).toEqual(["One", "Two", "Three"]);
    const card = cardElement("One");
    startTyping(card);
    type(field(card, "title"), " ");
    expect(label(card)).toBe("Untitled card");
    board.addCard();
    expect(cardElements().map(label)).toContain("Untitled card");
  });

  it("doesn't save anything when a board is shown", () => {
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows an empty board as one unnamed column to add cards to", () => {
    board.show(boardOf([]));
    expect(container.querySelectorAll(".fn-column")).toHaveLength(1);
    const spots = container.querySelectorAll(".fn-spot");
    expect(spots).toHaveLength(1);
    click(spots[0] ?? container);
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
      expect(titles()).toEqual(["One", "", "Three"]);
      board.redo();
      expect(boardCards()[2]?.color).toBe("orange");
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
    it("deletes the selected card and undo brings it back", () => {
      press(selectCard("Two"), "Delete");
      expect(boardCards().map(({ color }) => color)).toEqual([
        "sky",
        "gap",
        "sky",
      ]);
      board.undo();
      expect(boardCards()).toEqual(SAMPLE);
    });

    it("closes the empty spot a card left with a second Delete", () => {
      press(selectCard("Two"), "Delete");
      press(document.activeElement ?? container, "Delete");
      expect(titles()).toEqual(["One", "Three"]);
      expect(document.activeElement).toBe(cardElement("Three"));
      expect(onDelete).toHaveBeenCalledTimes(1);
      board.undo();
      board.undo();
      expect(boardCards()).toEqual(SAMPLE);
    });

    it("closes a spot with the up arrow on the blank card started there", () => {
      board.load(parseBoard("## One\n## %%gap%%\n## Two\n"));
      const spot = cardElements()[1] ?? container;
      click(spot);
      expect(spot.classList.contains("fn-card-new-and-blank")).toBe(true);
      click(spot.querySelector(".fn-card-move-up") ?? container);
      expect(titles()).toEqual(["One", "Two"]);
      expect(document.activeElement).toBe(cardElement("Two"));
      expect(board.isTyping).toBe(false);
      expect(confirmDelete).not.toHaveBeenCalled();
      board.undo();
      expect(boardCards()[1]?.color).toBe("gap");
      expect(board.canUndo).toBe(false);
    });

    it("puts pushed cards back with the up arrow on a new blank card", () => {
      const note = "## One\n## Two\n## %%gap%%\n## Three\n";
      board.load(parseBoard(note));
      press(selectCard("One"), "n");
      const added = cardElements()[1] ?? container;
      click(added.querySelector(".fn-card-move-up") ?? container);
      expect(writeBoard(board.contents())).toBe(note);
      expect(document.activeElement).toBe(cardElement("Two"));
      expect(board.canUndo).toBe(false);
    });

    it("only empties the spot with the trash can on a new blank card", () => {
      const note = "## One\n## %%gap%%\n## Two\n";
      board.load(parseBoard(note));
      const spot = cardElements()[1] ?? container;
      click(spot);
      click(spot.querySelector(".fn-card-delete") ?? container);
      expect(writeBoard(board.contents())).toBe(note);
      expect(document.activeElement).toBe(spot);
      expect(confirmDelete).not.toHaveBeenCalled();
    });

    it("swaps the up arrow for the down arrow once a new card has text", () => {
      press(selectCard("One"), "n");
      const added = cardElements()[1] ?? container;
      type(field(added, "title"), "New");
      expect(added.classList.contains("fn-card-new-and-blank")).toBe(false);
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
      expect(titles()).toEqual(["One", "", "Three"]);
      expect(boardCards()[2]?.color).toBe("orange");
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
        expect(titles()).toEqual(["One", "", "Three"]);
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

      it("asks about a column with cards, saying how many", () => {
        answerLater();
        board.load(parseBoard("# One\n## A\n## B\n"));
        const header = container.querySelector(".fn-column-header");
        if (!header) throw new Error("No header");
        click(header.querySelector(".fn-column-delete") ?? header);
        expect(confirmDelete).toHaveBeenCalledWith(
          "“One” and its 2 cards",
          expect.any(Function),
        );
        expect(titles()).toEqual(["A", "B"]);
      });

      it("doesn't ask about blank cards, gaps, or columns without cards", () => {
        board.load(parseBoard("##\n## %%gap%%\n# One\n## %%gap%%\n"));
        for (const card of cardElements().slice(0, 2)) {
          card.focus();
          press(card, "Delete");
        }
        click(container.querySelectorAll(".fn-column-delete")[0] ?? container);
        expect(writeBoard(board.contents())).toBe("");
        expect(confirmDelete).not.toHaveBeenCalled();
      });
    });

    it("deletes with the trash can", () => {
      const card = selectCard("One");
      const trash = card.querySelector(".fn-card-delete");
      if (!trash) throw new Error("No trash can");
      click(trash);
      expect(titles()).toEqual(["", "Two", "Three"]);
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
      const third = cardBox(layoutFor({ width: 1000, height: 800 }, cards(3)), {
        column: 0,
        index: 2,
      });
      expect(scroller.scrollTop).toBe(third.y - CARDS_TOP);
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

    it("moves the last card down into the empty row, and not above the first", () => {
      press(selectCard("One"), "ArrowUp", { altKey: true });
      expect(board.canUndo).toBe(false);
      press(selectCard("Three"), "ArrowDown", { altKey: true });
      expect(titles()).toEqual(["One", "Two", "", "Three"]);
      press(selectCard("Three"), "ArrowUp", { altKey: true });
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });
  });

  describe("columns", () => {
    const COLUMNS =
      "## Loose\n# Act One\n## A\n## B\n# Act Two\n# Act Three\n## C\n";

    beforeEach(() => {
      board.load(parseBoard(COLUMNS));
    });

    function headers(): string[] {
      return [...container.querySelectorAll(".fn-column-header")].map(
        (header) =>
          `${header.querySelector<HTMLInputElement>(".fn-column-name")?.value ?? ""}: ${String(parseInt(header.querySelector(".fn-column-count")?.textContent ?? ""))}`,
      );
    }

    function text(): string {
      return writeBoard(board.contents());
    }

    it("shows each column's name and how many cards it has", () => {
      expect(headers()).toEqual([
        ": 1",
        "Act One: 2",
        "Act Two: 0",
        "Act Three: 1",
      ]);
    });

    it("counts one card and none in words", () => {
      const counts = [...container.querySelectorAll(".fn-column-count")];
      expect(counts.map(({ textContent }) => textContent)).toEqual([
        "1 card",
        "2 cards",
        "0 cards",
        "1 card",
      ]);
    });

    it("reads each column's header before its cards", () => {
      const order = [...container.querySelectorAll(".fn-column, .fn-card")].map(
        (element) => (element.matches(".fn-column") ? "#" : "card"),
      );
      expect(order).toEqual([
        "#",
        "card",
        "#",
        "card",
        "card",
        "#",
        "#",
        "card",
      ]);
    });

    it("selects across columns with Left and Right, skipping empty ones", () => {
      press(selectCard("B"), "ArrowRight");
      expect(document.activeElement).toBe(cardElement("C"));
      press(cardElement("C"), "ArrowLeft");
      expect(document.activeElement).toBe(cardElement("A"));
    });

    it("moves a card along its row into the next column with Alt+Right", () => {
      press(selectCard("B"), "ArrowRight", { altKey: true });
      expect(text()).toBe(
        "## Loose\n# Act One\n## A\n# Act Two\n## %%gap%%\n\n## B\n# Act Three\n## C\n",
      );
      expect(document.activeElement).toBe(cardElement("B"));
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("drops the unnamed column once its last card leaves", () => {
      press(selectCard("Loose"), "ArrowRight", { altKey: true });
      expect(headers()[0]).toBe("Act One: 3");
    });

    it("selects the spot a deleted card left, else the card above", () => {
      press(selectCard("B"), "Delete");
      expect(document.activeElement).toBe(cardElement("A"));
      board.undo();
      press(selectCard("A"), "Delete");
      expect(document.activeElement).toBe(cardElements()[1]);
      press(selectCard("B"), "Delete");
      expect(document.activeElement).toBe(boardElement());
    });

    function column(index: number): HTMLElement {
      const found =
        container.querySelectorAll<HTMLElement>(".fn-column")[index];
      if (!found) throw new Error(`No column ${String(index)}`);
      return found;
    }

    function nameField(index: number): HTMLInputElement {
      const name =
        column(index).querySelector<HTMLInputElement>(".fn-column-name");
      if (!name) throw new Error("No name field");
      return name;
    }

    function headerElement(index: number): HTMLElement {
      const header =
        column(index).querySelector<HTMLElement>(".fn-column-header");
      if (!header) throw new Error("No header");
      return header;
    }

    function isSelected(index: number): boolean {
      return column(index).classList.contains("fn-column-selected");
    }

    function rename(index: number, value: string): HTMLInputElement {
      const name = nameField(index);
      name.focus();
      name.value = value;
      name.dispatchEvent(new Event("input", { bubbles: true }));
      return name;
    }

    function pressButton(selector: string, within: Element = container): void {
      const button = within.querySelector(selector);
      if (!button) throw new Error(`No ${selector}`);
      click(button);
    }

    it.each(["Enter", "Escape"])(
      "renames a column until %s, as one undo step",
      (key) => {
        const name = rename(1, "Act 1");
        rename(1, "Act 1, again");
        press(name, key);
        expect(board.isTyping).toBe(false);
        expect(document.activeElement).toBe(headerElement(1));
        expect(isSelected(1)).toBe(true);
        expect(text()).toBe(COLUMNS.replace("Act One", "Act 1, again"));
        board.undo();
        expect(text()).toBe(COLUMNS);
        expect(board.canUndo).toBe(false);
      },
    );

    it("changes nothing when a name is tapped but not typed in", () => {
      nameField(0).focus();
      press(nameField(0), "Enter");
      expect(text()).toBe(COLUMNS);
      expect(board.canUndo).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
    });

    it.each([".fn-column-badge", ".fn-column-count"])(
      "selects a column without typing when %s is clicked",
      (selector) => {
        pressButton(selector, column(1));
        expect(document.activeElement).toBe(headerElement(1));
        expect(isSelected(1)).toBe(true);
        expect(board.isTyping).toBe(false);
      },
    );

    it("types a selected column's name with the pencil, Enter, or a double-click", () => {
      const starts = [
        () => {
          pressButton(".fn-column-edit", column(1));
        },
        () => {
          press(headerElement(1), "Enter");
        },
        () => {
          column(1)
            .querySelector(".fn-column-toolbar")
            ?.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        },
      ];
      for (const start of starts) {
        pressButton(".fn-column-badge", column(1));
        start();
        expect(document.activeElement).toBe(nameField(1));
        expect(board.isTyping).toBe(true);
      }
      pressButton(".fn-column-edit", column(1));
      expect(board.isTyping).toBe(false);
      expect(isSelected(1)).toBe(true);
    });

    it("stops typing a name when the header is clicked outside it", () => {
      rename(1, "Act 1");
      click(nameField(1));
      expect(board.isTyping).toBe(true);
      pressButton(".fn-column-badge", column(1));
      expect(board.isTyping).toBe(false);
      expect(isSelected(1)).toBe(true);
      expect(headers()[1]).toBe("Act 1: 2");
    });

    it("stops typing a name when Shift+Tab moves focus to its header", () => {
      nameField(1).focus();
      headerElement(1).focus();
      expect(board.isTyping).toBe(false);
      expect(isSelected(1)).toBe(true);
    });

    it("selects one thing at a time", () => {
      const card = selectCard("A");
      pressButton(".fn-column-badge", column(1));
      expect(card.classList.contains("fn-card-selected")).toBe(false);
      selectCard("A");
      expect(isSelected(1)).toBe(false);
      press(card, "ArrowUp");
      press(headerElement(1), "Escape");
      expect(isSelected(1)).toBe(false);
      expect(document.activeElement).toBe(boardElement());
    });

    it("reaches headers with the arrows, empty columns included", () => {
      press(selectCard("A"), "ArrowUp");
      expect(document.activeElement).toBe(headerElement(1));
      press(headerElement(1), "ArrowRight");
      expect(document.activeElement).toBe(headerElement(2));
      press(headerElement(2), "ArrowDown");
      expect(document.activeElement).toBe(headerElement(2));
      press(headerElement(2), "ArrowLeft");
      press(headerElement(1), "ArrowDown");
      expect(document.activeElement).toBe(cardElement("A"));
    });

    it("leaves a selected column as it is on the keys that only cards use", () => {
      pressButton(".fn-column-badge", column(1));
      for (const key of ["1", "f"]) press(headerElement(1), key);
      expect(text()).toBe(COLUMNS);
      expect(isSelected(1)).toBe(true);
      expect(onChange).not.toHaveBeenCalled();
    });

    it("deletes a selected column and its cards with Delete, the unnamed one too", () => {
      pressButton(".fn-column-badge", column(1));
      press(headerElement(1), "Delete");
      expect(text()).toBe("## Loose\n# Act Two\n# Act Three\n## C\n");
      pressButton(".fn-column-badge", column(0));
      press(headerElement(0), "Delete");
      expect(text()).toBe("# Act Two\n# Act Three\n## C\n");
      expect(onDelete).toHaveBeenLastCalledWith(
        "“Column 1” and its 1 card",
        expect.any(Function),
      );
      expect(document.activeElement).toBe(boardElement());
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("has nothing to delete on an empty board", () => {
      board.load(parseBoard(""));
      pressButton(".fn-column-badge", column(0));
      press(headerElement(0), "Delete");
      expect(onDelete).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });

    it("outlines a selected column's cards, and only those", () => {
      const outlined = () =>
        cardElements()
          .filter(({ classList }) =>
            classList.contains("fn-card-in-selected-group"),
          )
          .map((card) => field(card, "title").value);
      pressButton(".fn-column-badge", column(1));
      expect(outlined()).toEqual(["A", "B"]);
      selectCard("A");
      expect(outlined()).toEqual([]);
    });

    it("adds cards and gaps at the top of a selected column", () => {
      pressButton(".fn-column-badge", column(1));
      press(headerElement(1), "g");
      expect(text()).toBe(COLUMNS.replace("## A", "## %%gap%%\n\n## A"));
      board.undo();
      pressButton(".fn-column-badge", column(1));
      press(headerElement(1), "n");
      expect(text()).toBe(COLUMNS.replace("## A", "##\n\n## A"));
      expect(board.isTyping).toBe(true);
    });

    it("keeps focus on the board when undo takes the selected column away", () => {
      pressButton(".fn-add-column");
      press(nameField(4), "Enter");
      expect(document.activeElement).toBe(headerElement(4));
      board.undo();
      expect(document.activeElement).toBe(boardElement());
    });

    it("scrolls to a header out of view, and not to one stuck in view", () => {
      showPaneAt(390);
      board.load(parseBoard(COLUMNS));
      const scroller = scrollerOfHeight(500);
      const top = (index: number) => parseFloat(column(index).style.top);
      scroller.scrollTop = top(1) + 100;
      press(selectCard("A"), "ArrowUp");
      expect(scroller.scrollTop).toBe(top(1) + 100);
      press(headerElement(1), "ArrowLeft");
      expect(scroller.scrollTop).toBe(top(0));
    });

    it("doesn't delete a column when a double-click lands on its trash can", () => {
      nameField(1).focus();
      column(1)
        .querySelector(".fn-column-delete")
        ?.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 2 }));
      expect(text()).toBe(COLUMNS);
      expect(board.isTyping).toBe(true);
    });

    it("deselects the card when a column is named, so keys can't act on it", () => {
      const card = selectCard("A");
      nameField(1).focus();
      expect(card.classList.contains("fn-card-selected")).toBe(false);
    });

    it("gives the unnamed column a # line once it's named, keeping the cursor", () => {
      const name = rename(0, "Prologue");
      expect(document.activeElement).toBe(name);
      expect(text()).toBe(`# Prologue\n\n${COLUMNS}`);
      press(name, "Enter");
      expect(headers()[0]).toBe("Prologue: 1");
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("leaves no # line when the unnamed column's new name is cleared", () => {
      rename(0, "P");
      press(rename(0, ""), "Enter");
      expect(text()).toBe(COLUMNS);
      expect(board.canUndo).toBe(false);
    });

    it("shows a new unnamed column above one that was just named", () => {
      press(rename(0, "Prologue"), "Enter");
      board.show(parseBoard(`## New\n${text()}`));
      expect(headers().slice(0, 2)).toEqual([": 1", "Prologue: 1"]);
    });

    it("keeps the name being typed when only the text above the board changed", () => {
      const name = rename(1, "Act 1");
      board.markSaved();
      board.show(parseBoard(`Stamped\n${text()}`));
      expect(board.isTyping).toBe(true);
      expect(document.activeElement).toBe(name);
    });

    it("deletes a column with its hidden text and gaps, as one undo step", () => {
      const note = "# One\nHidden\n## A\n## %%gap%%\n# Two\n## B\n";
      board.load(parseBoard(note));
      nameField(0).focus();
      pressButton(".fn-column-delete", column(0));
      expect(text()).toBe("# Two\n## B\n");
      expect(board.isTyping).toBe(false);
      expect(onDelete).toHaveBeenCalledWith(
        "“One” and its 1 card",
        expect.any(Function),
      );
      onDelete.mock.calls[0]?.[1]();
      expect(text()).toBe(note);
      expect(board.canUndo).toBe(false);
    });

    it("leaves an empty board when the only column is deleted", () => {
      board.load(parseBoard("# Act One\n## A\n"));
      pressButton(".fn-column-delete", column(0));
      expect(text()).toBe("");
      expect(headers()).toEqual([": 0"]);
    });

    it("adds an empty column at the end, typing its name", () => {
      pressButton(".fn-add-column");
      expect(document.activeElement).toBe(nameField(4));
      press(rename(4, "Act Four"), "Enter");
      expect(text()).toBe(`${COLUMNS}# Act Four\n\n`);
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it.each([
      ["before", "# New\n\n# Act One"],
      ["after", "# Act Two"],
    ])("adds a column %s the selected one, typing its name", (side, spot) => {
      pressButton(".fn-column-badge", column(1));
      pressButton(`.fn-column-add-${side}`, column(1));
      const added = side === "before" ? 1 : 2;
      expect(document.activeElement).toBe(nameField(added));
      press(rename(added, "New"), "Enter");
      expect(text()).toBe(
        side === "before"
          ? COLUMNS.replace("# Act One", spot)
          : COLUMNS.replace(spot, `# New\n\n${spot}`),
      );
      board.undo();
      board.undo();
      expect(text()).toBe(COLUMNS);
      expect(board.canUndo).toBe(false);
    });

    it("writes a # line for the unnamed column when one is added before it", () => {
      const header = headerElement(0);
      pressButton(".fn-column-add-before", column(0));
      expect(text()).toBe(`#\n\n#\n\n${COLUMNS}`);
      expect(headers().slice(0, 3)).toEqual([": 0", ": 1", "Act One: 2"]);
      expect(headerElement(1)).toBe(header);
      press(nameField(0), "Enter");
      board.undo();
      expect(text()).toBe(COLUMNS);
    });

    it("keeps the unnamed column as it is when one is added after it", () => {
      pressButton(".fn-column-add-after", column(0));
      expect(text()).toBe(COLUMNS.replace("# Act One", "#\n\n# Act One"));
    });

    it.each([
      [".fn-column-add-before", 0],
      [".fn-column-add-after", 1],
      [".fn-add-column", 1],
    ])("makes an empty board two columns with %s", (selector, added) => {
      board.load(parseBoard(""));
      pressButton(selector);
      expect(headers()).toEqual([": 0", ": 0"]);
      expect(document.activeElement).toBe(nameField(added));
      expect(text()).toBe("#\n\n#\n\n");
    });

    it("keeps a name being typed when a column is added beside it", () => {
      rename(1, "Act 1");
      pressButton(".fn-column-add-after", column(1));
      expect(headers().slice(1, 4)).toEqual(["Act 1: 2", ": 0", "Act Two: 0"]);
      expect(document.activeElement).toBe(nameField(2));
    });

    it("adds a column with Shift+N after the selected card's or header's, else at the end", () => {
      const shift = { shiftKey: true };
      press(selectCard("A"), "N", shift);
      expect(document.activeElement).toBe(nameField(2));
      press(nameField(2), "Enter");
      press(headerElement(2), "N", shift);
      expect(document.activeElement).toBe(nameField(3));
      press(nameField(3), "Enter");
      press(headerElement(3), "Escape");
      press(boardElement(), "N", shift);
      expect(document.activeElement).toBe(nameField(6));
      expect(titles()).toEqual(["Loose", "A", "B", "C"]);
    });

    it("adds a card in the empty spot that is pressed", () => {
      pressButton(".fn-spot", column(1));
      expect(text()).toBe(COLUMNS.replace("## B\n", "## B\n##\n\n"));
      expect(board.isTyping).toBe(true);
      expect(headers()[1]).toBe("Act One: 3");
    });

    it("keeps naming the unnamed column when only the text above changed", () => {
      const name = rename(0, "Pro");
      board.markSaved();
      const saved = text();
      rename(0, "Prologue");
      board.show(parseBoard(`Stamped\n${saved}`));
      expect(document.activeElement).toBe(name);
      expect(text()).toBe(`Stamped\n# Prologue\n\n${COLUMNS}`);
    });

    it("stops naming on flip all, leaving the column selected", () => {
      nameField(1).focus();
      board.flipAllCards();
      expect(board.isTyping).toBe(false);
      expect(document.activeElement).toBe(headerElement(1));
    });

    it("still undoes a delete from its notice after a save or a tap on a name", () => {
      pressButton(".fn-column-delete", column(1));
      board.show(parseBoard(`Stamped\n${text()}`));
      nameField(1).focus();
      onDelete.mock.calls[0]?.[1]();
      expect(text()).toBe(`Stamped\n${COLUMNS}`);
    });

    it("brings back cards hidden by a comment left open in a deleted column's name", () => {
      press(rename(1, "Act %%one"), "Enter");
      expect(titles()).toEqual(["Loose"]);
      pressButton(".fn-column-delete", column(1));
      expect(text()).toBe(COLUMNS.replace("# Act One\n", ""));
    });

    it("keeps Add column last in Tab order", () => {
      const buttons = container.querySelectorAll(
        ".fn-add-column, .fn-spot, .fn-column-header, .fn-card",
      );
      expect(buttons[buttons.length - 1]?.className).toBe("fn-add-column");
    });

    it("scrolls sideways to a card selected in a column out of view", () => {
      press(selectCard("B"), "ArrowRight");
      const scroller = container.querySelector(".fn-board-scroller");
      expect(scroller?.scrollLeft).toBe(340);
    });

    it("scrolls sideways while a card is held near the right edge", () => {
      const scroller = container.querySelector(".fn-board-scroller");
      if (!scroller) throw new Error("No scroller");
      vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
        new DOMRect(0, 0, 1000, 800),
      );
      const init = { bubbles: true, buttons: 1, pointerId: 1, clientY: 400 };
      cardElement("A").dispatchEvent(
        new PointerEvent("pointerdown", { ...init, clientX: 500 }),
      );
      document.dispatchEvent(
        new PointerEvent("pointermove", { ...init, clientX: 990 }),
      );
      expect(scroller.scrollLeft).toBeGreaterThan(0);
      expect(scroller.scrollTop).toBe(0);
    });

    it("names an unnamed column by its place, without writing to the note", () => {
      board.load(parseBoard("## Loose\n# Act One\n#\n## A\n"));
      expect([0, 1, 2].map((i) => nameField(i).placeholder)).toEqual([
        "Column 1",
        "Column 2",
        "Column 3",
      ]);
      expect([0, 1, 2].map((i) => nameField(i).value)).toEqual([
        "",
        "Act One",
        "",
      ]);
      expect(text()).toBe("## Loose\n# Act One\n#\n## A\n");
      pressButton(".fn-column-delete", column(2));
      expect(onDelete).toHaveBeenCalledWith(
        "“Column 3” and its 1 card",
        expect.any(Function),
      );
    });

    describe("moving a column", () => {
      const names = () => headers().map((header) => header.split(":")[0]);

      function point(
        type: string,
        target: EventTarget,
        clientX: number,
        init: PointerEventInit = {},
      ): void {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            buttons: type === "pointerup" ? 0 : 1,
            pointerId: 1,
            clientX,
            clientY: 0,
            ...init,
          }),
        );
      }

      function line(): HTMLElement {
        const found = container.querySelector<HTMLElement>(".fn-drop-line");
        if (!found) throw new Error("No line");
        return found;
      }

      it("moves with Alt and an arrow, cards and hidden text included, as one undo step", () => {
        const note = "# One\nHidden\n## A\n## %%gap%%\n# Two\n## B\n";
        board.load(parseBoard(note));
        pressButton(".fn-column-badge", column(0));
        press(headerElement(0), "ArrowRight", { altKey: true });
        expect(text()).toBe("# Two\n## B\n# One\nHidden\n## A\n");
        expect(document.activeElement).toBe(headerElement(1));
        press(headerElement(1), "ArrowRight", { altKey: true });
        expect(names()).toEqual(["Two", "One"]);
        board.undo();
        expect(text()).toBe(note);
        expect(board.canUndo).toBe(false);
      });

      it("writes a # line for the unnamed column only when it's no longer first", () => {
        pressButton(".fn-column-badge", column(2));
        press(headerElement(2), "ArrowLeft", { altKey: true });
        expect(text()).toBe(
          "## Loose\n# Act Two\n# Act One\n## A\n## B\n# Act Three\n## C\n",
        );
        press(headerElement(1), "ArrowLeft", { altKey: true });
        expect(text()).toBe(
          "# Act Two\n#\n\n## Loose\n# Act One\n## A\n## B\n# Act Three\n## C\n",
        );
      });

      it("moves where the line shows when its header is dragged", () => {
        const header = headerElement(1);
        point("pointerdown", header, 0);
        point("pointermove", document, 340);
        expect(line().hidden).toBe(true);
        point("pointermove", document, 660);
        expect(line().hidden).toBe(false);
        expect(line().style.transform).toBe("translate(1008px, 0px)");
        const along = (title: string) =>
          cardElement(title).classList.contains("fn-card-moving-along");
        expect(["A", "B", "C"].map(along)).toEqual([true, true, false]);
        expect(text()).toBe(COLUMNS);
        point("pointerup", document, 660);
        expect(names()).toEqual(["", "Act Two", "Act One", "Act Three"]);
        expect(headerElement(2)).toBe(header);
        expect(isSelected(2)).toBe(true);
        expect(header.style.transform).toBe("");
        expect(line().hidden).toBe(true);
        expect(along("A")).toBe(false);
        board.undo();
        expect(text()).toBe(COLUMNS);
      });

      it("stays put when dropped where it was or let go with Escape", () => {
        point("pointerdown", headerElement(1), 0);
        point("pointermove", document, 660);
        press(headerElement(1), "Escape");
        expect(line().hidden).toBe(true);
        point("pointerdown", headerElement(1), 0);
        point("pointermove", document, 340);
        point("pointerup", document, 340);
        expect(text()).toBe(COLUMNS);
        expect(board.canUndo).toBe(false);
        expect(onChange).not.toHaveBeenCalled();
      });

      it("lets go when the note changes elsewhere", () => {
        const header = headerElement(1);
        point("pointerdown", header, 0);
        point("pointermove", document, 660);
        board.show(parseBoard(`${COLUMNS}## New\n`));
        point("pointerup", document, 660);
        expect(text()).toBe(`${COLUMNS}## New\n`);
        expect(line().hidden).toBe(true);
        expect(header.style.transform).toBe("");
      });

      it("doesn't start from a button or a name being typed", () => {
        pressButton(".fn-column-badge", column(1));
        const pencil = column(1).querySelector(".fn-column-edit");
        if (!pencil) throw new Error("No pencil");
        point("pointerdown", pencil, 0);
        point("pointermove", document, 660);
        point("pointerup", document, 660);
        click(pencil);
        point("pointerdown", nameField(1), 0);
        point("pointermove", document, 660);
        point("pointerup", document, 660);
        expect(text()).toBe(COLUMNS);
        expect(board.isTyping).toBe(true);
      });

      it("scrolls the board only sideways, though the header is at its top edge", () => {
        const scroller = container.querySelector(".fn-board-scroller");
        if (!scroller) throw new Error("No scroller");
        vi.spyOn(scroller, "getBoundingClientRect").mockReturnValue(
          new DOMRect(0, 0, 1000, 800),
        );
        scroller.scrollTop = 200;
        point("pointerdown", headerElement(1), 500, { clientY: 10 });
        point("pointermove", document, 990, { clientY: 10 });
        expect(scroller.scrollLeft).toBeGreaterThan(0);
        expect(scroller.scrollTop).toBe(200);
      });

      it("is off in the stacked list", () => {
        showPaneAt(390);
        board.load(parseBoard(COLUMNS));
        point("pointerdown", headerElement(1), 0);
        point("pointermove", document, 660);
        point("pointerup", document, 660);
        pressButton(".fn-column-badge", column(1));
        press(headerElement(1), "ArrowRight", { altKey: true });
        expect(text()).toBe(COLUMNS);
      });
    });

    describe("dragging past the last column", () => {
      function point(type: string, target: EventTarget, x: number): void {
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            buttons: type === "pointerup" ? 0 : 1,
            pointerId: 1,
            clientX: x,
            clientY: 0,
          }),
        );
      }

      function drag(...stops: number[]): void {
        point("pointerdown", cardElement("A"), 0);
        for (const x of stops) point("pointermove", document, x);
      }

      it("puts the card in one new column, as one undo step", () => {
        drag(1300, 3000);
        expect(headers()).toHaveLength(5);
        point("pointerup", document, 3000);
        expect(text()).toBe(
          `${COLUMNS.replace("## A\n", "## %%gap%%\n\n")}#\n\n## A\n`,
        );
        expect(nameField(4).placeholder).toBe("Column 5");
        expect(cardElement("A").classList.contains("fn-card-selected")).toBe(
          true,
        );
        expect(board.isTyping).toBe(false);
        board.undo();
        expect(text()).toBe(COLUMNS);
        expect(board.canUndo).toBe(false);
      });

      it("adds no column when the card is dragged back or let go with Escape", () => {
        drag(1300, 340);
        expect(headers()).toHaveLength(4);
        point("pointermove", document, 1300);
        press(cardElement("A"), "Escape");
        expect(headers()).toHaveLength(4);
        expect(text()).toBe(COLUMNS);
        expect(onChange).not.toHaveBeenCalled();
      });
    });

    it("gives a card in an empty spot the selected card's color, only in its column", () => {
      const colored = COLUMNS.replace("## A", "## A %%purple%%");
      board.load(parseBoard(colored));
      selectCard("A");
      pressButton(".fn-spot", column(1));
      expect(boardCards()[3]?.color).toBe("purple");
      board.load(parseBoard(colored));
      selectCard("A");
      pressButton(".fn-spot", column(3));
      expect(boardCards()[4]?.color).toBe("sky");
    });

    it("stacks the columns in a phone's width, in the same order", () => {
      showPaneAt(390);
      board.load(parseBoard(COLUMNS));
      const tops = [0, 1, 2, 3].map((i) => parseFloat(column(i).style.top));
      expect(tops).toEqual([0, 316, 792, 948]);
      expect(cardElement("A").style.transform).toBe("translate(16px, 408px)");
      expect(cardElement("A").style.width).toBe("358px");
    });

    it("keeps an emptied unnamed column in place until its card is dropped", () => {
      const card = cardElement("Loose");
      const move = (type: string, target: EventTarget, x: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            buttons: type === "pointerup" ? 0 : 1,
            pointerId: 1,
            clientX: x,
            clientY: 0,
          }),
        );
      move("pointerdown", card, 0);
      move("pointermove", document, 340);
      expect(headers().slice(0, 2)).toEqual([": 0", "Act One: 3"]);
      move("pointermove", document, 20);
      expect(headers().slice(0, 2)).toEqual([": 1", "Act One: 2"]);
      move("pointermove", document, 340);
      move("pointerup", document, 340);
      expect(headers()[0]).toBe("Act One: 3");
      expect(text()).toBe(
        "# Act One\n## Loose\n## A\n## B\n# Act Two\n# Act Three\n## C\n",
      );
    });
  });

  describe("empty spots", () => {
    const text = () => writeBoard(board.contents());
    const selected = () => container.querySelector(".fn-card-selected");

    beforeEach(() => {
      board.load(parseBoard("# A\n## One\n## Two\n# B\n"));
    });

    it("adds one below the selected card with G, selected, as one undo step", () => {
      press(selectCard("One"), "g");
      expect(text()).toBe("# A\n## One\n## %%gap%%\n\n## Two\n# B\n");
      expect(selected()?.getAttribute("aria-label")).toBe("Empty spot");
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

    it("keeps typed text when the toolbar's down arrow opens a spot", () => {
      const card = cardElement("One");
      startTyping(card);
      type(field(card, "title"), "First");
      click(card.querySelector(".fn-card-move-down") ?? container);
      expect(boardCards().map(({ title, color }) => [title, color])).toEqual([
        ["First", "sky"],
        ["", "gap"],
        ["Two", "sky"],
      ]);
    });

    const spotsIn = (index: number): HTMLElement[] => {
      const column = container.querySelectorAll(".fn-column")[index];
      return [...(column?.querySelectorAll<HTMLElement>(".fn-spot") ?? [])];
    };

    it("shows every column's empty spots, down to one row past the longest", () => {
      expect([spotsIn(0).length, spotsIn(1).length]).toEqual([1, 3]);
    });

    it("starts a card in the row clicked, saving the spots above it", () => {
      click(spotsIn(1)[2] ?? container);
      const title = document.activeElement as HTMLTextAreaElement;
      type(title, "Late");
      press(title, "Escape");
      expect(text()).toBe(
        "# A\n## One\n## Two\n# B\n## %%gap%%\n\n## %%gap%%\n\n## Late\n\n",
      );
      const counts = container.querySelectorAll(".fn-column-count");
      expect(counts[1]?.textContent).toBe("1 card");
    });

    it("goes back to an empty spot, saved as before, when a new card is left blank", () => {
      const before = text();
      click(spotsIn(1)[2] ?? container);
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

    it("lets N push cards down only as far as the next empty spot", () => {
      board.load(parseBoard("## One\n## Two\n## %%gap%%\n## Three\n"));
      press(selectCard("One"), "n");
      expect(titles()).toEqual(["One", "", "Two", "Three"]);
    });

    describe("between cards", () => {
      const note = "## One\n## %%gap%%\n## Two\n";
      const gap = () => cardElements()[1] ?? container;

      beforeEach(() => {
        board.load(parseBoard(note));
      });

      it("starts a card when clicked, and a double-click keeps typing", () => {
        const spot = gap();
        click(spot);
        spot.dispatchEvent(
          new MouseEvent("click", { bubbles: true, detail: 2 }),
        );
        spot.dispatchEvent(new MouseEvent("dblclick", { bubbles: true }));
        expect(board.isTyping).toBe(true);
        expect(document.activeElement).toBe(field(spot, "title"));
      });

      it("can move cards up only with a card below it", () => {
        board.load(parseBoard("## %%gap%%\n## One\n## %%gap%%\n"));
        const nothingBelow = cardElements().map((card) =>
          card.classList.contains("fn-card-nothing-below"),
        );
        expect(nothingBelow).toEqual([false, true, true]);
      });

      it("starts a card with Enter", () => {
        gap().focus();
        press(gap(), "Enter");
        expect(board.isTyping).toBe(true);
      });

      it("closes with its up arrow, without asking or a notice", () => {
        click(gap().querySelector(".fn-card-close-spot") ?? container);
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
        expect(gap().dataset.fnCardSide).toBe("front");
      });
    });
  });

  describe("rows", () => {
    const NOTE = "# A\n## A1\n## A2\n## A3\n# B\n## B1\n## %%gap%%\n## B3\n";
    const text = () => writeBoard(board.contents());
    const rows = () => [
      ...container.querySelectorAll<HTMLElement>(".fn-row-header"),
    ];
    const row = (number: number): HTMLElement => {
      const found = rows()[number - 1];
      if (!found) throw new Error(`No row ${String(number)}`);
      return found;
    };
    const pressRowButton = (number: number, name: string) => {
      click(row(number));
      click(row(number).querySelector(`.fn-row-${name}`) ?? container);
    };
    // Each column's titles, with "-" for an empty spot.
    const grid = () => {
      const columns: string[][] = [];
      for (const item of board.contents().items) {
        if (!isCard(item)) columns.push([]);
        else columns.at(-1)?.push(item.color === "gap" ? "-" : item.title);
      }
      return columns.map((titles) => titles.join(" "));
    };

    beforeEach(() => {
      board.load(parseBoard(NOTE));
    });

    it("numbers each row down to the last card", () => {
      expect(rows().map((element) => element.textContent)).toEqual([
        "1",
        "2",
        "3",
      ]);
      board.load(parseBoard(""));
      expect(rows()).toHaveLength(0);
    });

    it("outlines a selected row's cards", () => {
      click(row(1));
      expect(row(1).classList.contains("fn-row-selected")).toBe(true);
      const outlined = cardElements().filter((card) =>
        card.classList.contains("fn-card-in-selected-group"),
      );
      expect(outlined).toEqual([cardElement("A1"), cardElement("B1")]);
      press(row(1), "Escape");
      expect(row(1).classList.contains("fn-row-selected")).toBe(false);
    });

    it("adds an empty row above or below, selected, as one undo step", () => {
      pressRowButton(2, "add-before");
      expect(grid()).toEqual(["A1 - A2 A3", "B1 - - B3"]);
      expect(document.activeElement).toBe(row(2));
      board.undo();
      expect(text()).toBe(NOTE);
      pressRowButton(1, "add-after");
      expect(grid()).toEqual(["A1 - A2 A3", "B1 - - B3"]);
    });

    it("deletes a row with its cards once that's confirmed, as one undo step", () => {
      pressRowButton(1, "delete");
      expect(confirmDelete).toHaveBeenCalledWith(
        "row 1 and its 2 cards",
        expect.any(Function),
      );
      expect(grid()).toEqual(["A2 A3", "- B3"]);
      expect(container.querySelector(".fn-row-selected")).toBeNull();
      onDelete.mock.calls[0]?.[1]();
      expect(text()).toBe(NOTE);
      expect(board.canUndo).toBe(false);
    });

    it("deletes an empty row without asking", () => {
      board.load(parseBoard("# A\n## A1\n## %%gap%%\n## A3\n"));
      row(2).focus();
      press(row(2), "Delete");
      expect(grid()).toEqual(["A1 A3"]);
      expect(confirmDelete).not.toHaveBeenCalled();
    });

    it("moves with Alt and an arrow, stopping at the ends", () => {
      row(1).focus();
      press(row(1), "ArrowUp", { altKey: true });
      expect(board.canUndo).toBe(false);
      press(row(1), "ArrowDown", { altKey: true });
      expect(grid()).toEqual(["A2 A1 A3", "- B1 B3"]);
      expect(document.activeElement).toBe(row(2));
    });

    it("moves past the end of a shorter column, keeping its cards in their rows", () => {
      board.load(parseBoard("# A\n## A1\n## A2\n## A3\n# B\n## B1\n"));
      row(1).focus();
      press(row(1), "ArrowDown", { altKey: true });
      expect(grid()).toEqual(["A2 A1 A3", "- B1"]);
      press(row(2), "ArrowUp", { altKey: true });
      expect(grid()).toEqual(["A1 A2 A3", "B1"]);
    });

    it("goes between rows and cards with the arrows", () => {
      press(selectCard("A2"), "ArrowLeft");
      expect(document.activeElement).toBe(row(2));
      press(row(2), "ArrowUp");
      expect(document.activeElement).toBe(row(1));
      press(row(1), "ArrowRight");
      expect(document.activeElement).toBe(cardElement("A1"));
    });

    it("fills the selected row's first empty spot with N", () => {
      row(2).focus();
      press(row(2), "n");
      expect(grid()).toEqual(["A1 A2 A3", "B1  B3"]);
      expect(board.isTyping).toBe(true);
    });

    it("moves where the line shows when its number is dragged", () => {
      const line = container.querySelector<HTMLElement>(".fn-drop-line");
      const point = (type: string, target: EventTarget, y: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            buttons: type === "pointerup" ? 0 : 1,
            pointerId: 1,
            clientX: 10,
            clientY: y,
          }),
        );
      point("pointerdown", row(1), 0);
      point("pointermove", document, 492);
      expect(line?.hidden).toBe(false);
      expect(line?.style.transform).toBe("translate(0px, 680px)");
      expect(text()).toBe(NOTE);
      point("pointerup", document, 492);
      expect(grid()).toEqual(["A2 A3 A1", "- B3 B1"]);
      expect(line?.hidden).toBe(true);
      board.undo();
      expect(text()).toBe(NOTE);
    });

    it("hides in the stacked list, which has no rows", () => {
      click(row(1));
      showPaneAt(390);
      board.show(parseBoard(`${NOTE}## New\n`));
      const strip = container.querySelector<HTMLElement>(".fn-rows");
      expect(strip?.hidden).toBe(true);
      expect(container.querySelector(".fn-row-selected")).toBeNull();
      press(selectCard("A1"), "ArrowLeft");
      expect(document.activeElement).toBe(cardElement("A1"));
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

      it("stays at the end when a scrolled board gets shorter", () => {
        cardElements()[19]?.focus();
        scroller.scrollTop = 5000;
        press(boardElement(), "-");
        expect(scroller.scrollTop).toBe(boardHeight() - 800);
      });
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
      expect(place()).toBe("translate(310px, 92px)");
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
    const thirdPlace = cardBox(
      layoutFor({ width: 1000, height: 800 }, cards(3)),
      {
        column: 0,
        index: 2,
      },
    ).y;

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

    it("fills an empty spot without moving anything else", () => {
      board.load(parseBoard("## One\n## Two\n## %%gap%%\n## Three\n"));
      startDrag("One");
      pointer("pointerup", document, thirdPlace);
      expect(titles()).toEqual(["", "Two", "One", "Three"]);
    });

    it("doesn't pick up an empty spot", () => {
      board.load(parseBoard("## One\n## %%gap%%\n## Three\n"));
      const gap = cardElements()[1] ?? container;
      pointer("pointerdown", gap, 0);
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
