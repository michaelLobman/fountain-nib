// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeatBoard } from "../../src/beats/beatBoard";
import { parseBoard, writeBoard } from "../../src/beats/boardText";
import type { Board, Card } from "../../src/beats/boardText";
import { cardPosition, gridFor } from "../../src/beats/grid";

const SAMPLE: Card[] = [
  { title: "One", description: "First beat", color: "sky" },
  { title: "Two", description: "", color: "orange" },
  { title: "Three", description: "", color: "sky" },
];

function boardOf(cards: readonly Card[], preamble = ""): Board {
  return { preamble, cards };
}

let container: HTMLElement;
let board: BeatBoard;
let onChange: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  onChange = vi.fn<() => void>();
  board = new BeatBoard(container, { onChange, enterAddsLine: false });
  board.show(boardOf(SAMPLE));
});

afterEach(() => {
  board.destroy();
});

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

function titles(): string[] {
  return board.cards().map((card) => card.title);
}

function press(target: Element, key: string, init: KeyboardEventInit = {}) {
  target.dispatchEvent(
    new KeyboardEvent("keydown", { key, bubbles: true, ...init }),
  );
}

function click(target: Element): void {
  target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}

function type(
  area: HTMLInputElement | HTMLTextAreaElement,
  value: string,
): void {
  area.value = value;
  area.dispatchEvent(new Event("input", { bubbles: true }));
}

function field(card: Element, name: "title" | "description") {
  const area = card.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `.fn-card-${name}`,
  );
  if (!area) throw new Error(`No ${name}`);
  return area;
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

  it("doesn't save anything when a board is shown", () => {
    expect(onChange).not.toHaveBeenCalled();
  });

  it("shows a hint only while the board is empty", () => {
    const hint = container.querySelector<HTMLElement>(".fn-board-empty");
    expect(hint?.hidden).toBe(true);
    board.show(boardOf([]));
    expect(hint?.hidden).toBe(false);
  });

  describe("typing", () => {
    it("starts with one click and saves each change", () => {
      const card = cardElement("One");
      click(card);
      expect(board.isTyping).toBe(true);
      expect(document.activeElement).toBe(field(card, "title"));
      type(field(card, "title"), "One!");
      expect(titles()[0]).toBe("One!");
      expect(onChange).toHaveBeenCalled();
    });

    it("stops on Escape, leaving the card selected, as one undo step", () => {
      const card = cardElement("One");
      click(card);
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
        click(card);
        type(field(card, name), "Typed");
        press(field(card, name), "Enter");
        expect(board.isTyping).toBe(false);
        expect(card.classList.contains("fn-card-selected")).toBe(true);
        expect(board.cards()[1]?.[name]).toBe("Typed");
      },
    );

    it("adds a line to the description on Cmd/Ctrl+Enter", () => {
      const card = cardElement("Two");
      click(card);
      const description = field(card, "description");
      description.focus();
      type(description, "First");
      description.setSelectionRange(5, 5);
      press(description, "Enter", { metaKey: true });
      expect(board.isTyping).toBe(true);
      expect(board.cards()[1]?.description).toBe("First\n");
    });

    it("leaves Shift+Enter to the description, for a new line", () => {
      const card = cardElement("Two");
      click(card);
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

    it("shows the whole title on hover", () => {
      const card = cardElement("One");
      click(card);
      type(field(card, "title"), "A long title that runs past the card");
      expect(field(card, "title").title).toBe(
        "A long title that runs past the card",
      );
    });

    it("keeps a pasted title on one line", () => {
      const card = cardElement("One");
      click(card);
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
      click(card);
      type(field(card, "description"), "Before\n## Four\nAfter");
      press(field(card, "description"), "Escape");
      expect(titles()).toEqual(["One", "Two", "Three", "Four"]);
      expect(board.cards()[3]?.description).toBe("After");
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
    });
  });

  describe("adding", () => {
    it("adds an empty sky card after the selected one, selected but not typing", () => {
      press(selectCard("Two"), "n");
      expect(titles()).toEqual(["One", "Two", "", "Three"]);
      expect(board.cards()[2]?.color).toBe("sky");
      expect(board.isTyping).toBe(false);
      expect(document.activeElement).toBe(cardElements()[2]);
      expect(onChange).toHaveBeenCalledTimes(1);
    });

    it("adds at the end with + when no card is selected", () => {
      const add = container.querySelector(".fn-board-add");
      if (!add) throw new Error("No add button");
      click(add);
      click(add);
      expect(titles()).toEqual(["One", "Two", "Three", "", ""]);
    });

    describe("on a phone", () => {
      beforeEach(() => {
        board.destroy();
        container.replaceChildren();
        board = new BeatBoard(container, { onChange, enterAddsLine: true });
        board.show(boardOf(SAMPLE));
      });

      it("leaves Enter in the description as a new line", () => {
        const card = cardElement("Two");
        click(card);
        const enter = new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          cancelable: true,
        });
        field(card, "description").dispatchEvent(enter);
        expect(enter.defaultPrevented).toBe(false);
        expect(board.isTyping).toBe(true);
      });

      it("moves from the title to the description on Enter", () => {
        const card = cardElement("Two");
        click(card);
        press(field(card, "title"), "Enter");
        expect(document.activeElement).toBe(field(card, "description"));
      });
    });
  });

  describe("deleting", () => {
    it("deletes the selected card and undo brings it back", () => {
      press(selectCard("Two"), "Delete");
      expect(titles()).toEqual(["One", "Three"]);
      board.undo();
      expect(board.cards()).toEqual(SAMPLE);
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
      expect(board.cards()[0]?.color).toBe("purple");
      expect(cardElement("One").dataset.fnCardColor).toBe("purple");
    });

    it("colors from the palette while typing, as its own undo step", () => {
      const card = cardElement("One");
      click(card);
      type(field(card, "title"), "Changed");
      const green = card.querySelector(
        '.fn-card-swatch[data-fn-card-color="green"]',
      );
      if (!green) throw new Error("No green swatch");
      click(green);
      expect(board.cards()[0]?.color).toBe("green");
      expect(board.isTyping).toBe(true);
      expect(board.undo()).toBe(false);
      press(field(card, "title"), "Escape");
      board.undo();
      expect(board.cards()[0]).toMatchObject({
        title: "Changed",
        color: "sky",
      });
      board.undo();
      expect(board.cards()[0]?.title).toBe("One");
    });

    it("does nothing when the card already has the color", () => {
      press(selectCard("Two"), "2");
      expect(onChange).not.toHaveBeenCalled();
      expect(board.canUndo).toBe(false);
    });
  });

  describe("moving with the keyboard", () => {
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

    it("doesn't move a card past the end", () => {
      press(selectCard("Three"), "ArrowDown", { altKey: true });
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.canUndo).toBe(false);
    });
  });

  describe("dragging", () => {
    const thirdPlace = cardPosition(gridFor(0), 2).y;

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
      click(card);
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
      click(card);
      type(field(card, "title"), "Changed");
      field(card, "title").blur();
      expect(board.isTyping).toBe(false);
      expect(board.canUndo).toBe(true);
    });

    it("switches between title and description with Tab", () => {
      const card = cardElement("One");
      click(card);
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

  describe("a preamble that leaves a comment open", () => {
    it("takes a new card into the preamble, and undo takes it back out", () => {
      const preamble = "%% open comment\n";
      board.show(boardOf([], preamble));
      press(container.querySelector(".fn-board") ?? container, "n");
      const card = cardElements()[0];
      if (!card) throw new Error("No new card");
      click(card);
      type(field(card, "title"), "Foo");
      press(field(card, "title"), "Escape");
      expect(board.cards()).toEqual([]);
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

    it("forgets the undo history, so undo can't overwrite it", () => {
      press(selectCard("One"), "Delete");
      board.show(boardOf(SAMPLE));
      board.undo();
      expect(board.cards()).toEqual(SAMPLE);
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
      click(card);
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
      click(card);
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
      click(third);
      type(field(third, "title"), "Third");
      board.show(boardOf([{ ...empty, title: "Changed" }, empty, empty]));
      expect(titles()).toEqual(["Changed", "", "Third"]);
    });

    it("keeps what's being typed when the change carries the last saved version", () => {
      const card = cardElement("Two");
      click(card);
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
      click(card);
      type(field(card, "title"), "Two, the ");
      board.markSaved();
      type(field(card, "title"), "Two, the end");
      const onDisk = parseBoard(
        writeBoard({
          preamble: "---\nupdated: now\n---\n",
          cards: board.cards(),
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
      click(card);
      type(field(card, "title"), "Two, typed");
      board.show(
        boardOf(
          SAMPLE.map((c, i) =>
            i === 1 ? { ...c, title: "Two, elsewhere" } : c,
          ),
        ),
      );
      press(container.querySelector(".fn-board") ?? container, "Backspace");
      expect(titles()).toEqual(["One", "Two, elsewhere", "Three"]);
    });

    it("keeps undo when only the text above the cards changed", () => {
      press(selectCard("Three"), "Delete");
      board.show(boardOf(SAMPLE.slice(0, 2), "---\nupdated: now\n---\n"));
      board.undo();
      expect(titles()).toEqual(["One", "Two", "Three"]);
      expect(board.contents().preamble).toBe("---\nupdated: now\n---\n");
    });

    it("keeps the elements of cards that didn't change", () => {
      const two = cardElement("Two");
      board.show(boardOf(SAMPLE.slice(1)));
      expect(cardElement("Two")).toBe(two);
    });
  });
});
