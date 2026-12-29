// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BeatBoard } from "../../src/beats/beatBoard";
import { parseBoard, writeBoard } from "../../src/beats/boardText";

const NOTE = "# Act One\n## A\n## B %%orange%%\n#\n## C\n##\n";

let container: HTMLElement;
let board: BeatBoard;
let onChange: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(700);
  document.body.innerHTML = "";
  container = document.createElement("div");
  document.body.append(container);
  onChange = vi.fn<() => void>();
  board = new BeatBoard(container, {
    onChange,
    onDelete: () => undefined,
    mobile: true,
  });
  board.load(parseBoard(NOTE));
  board.toggleOverview();
});

afterEach(() => {
  board.destroy();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function text(): string {
  return writeBoard(board.contents());
}

function isOpen(): boolean {
  return container.querySelector(".fn-overview:not([hidden])") !== null;
}

function cards(): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(".fn-overview-card")];
}

function card(title: string): HTMLElement {
  const found = cards().find((element) => element.textContent === title);
  if (!found) throw new Error(`No card titled ${title}`);
  return found;
}

function headers(): (string | null)[] {
  return [...container.querySelectorAll(".fn-overview-header")].map(
    (header) => header.textContent,
  );
}

function touch(type: string, target: EventTarget, x: number, y = 0): void {
  target.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      buttons: type === "pointerup" ? 0 : 1,
      pointerId: 1,
      pointerType: "touch",
      clientX: x,
      clientY: y,
    }),
  );
}

function holdAndDrag(title: string, x: number, y: number): void {
  touch("pointerdown", card(title), 0);
  vi.advanceTimersByTime(220);
  touch("pointermove", document, x, y);
}

describe("the overview", () => {
  it("shows every column's name and its cards' titles, in story order", () => {
    expect(headers()).toEqual(["Act One", "Column 2"]);
    expect(cards().map((element) => element.textContent)).toEqual([
      "A",
      "B",
      "C",
      "Untitled",
    ]);
    expect(card("B").dataset.fnCardColor).toBe("orange");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("closes on a tapped card and selects it, without typing", () => {
    card("C").click();
    expect(isOpen()).toBe(false);
    const selected = container.querySelector(".fn-card-selected");
    expect(selected?.getAttribute("aria-label")).toBe("C");
    expect(document.activeElement).toBe(selected);
    expect(board.isTyping).toBe(false);
  });

  it("puts the tapped card at the top, even if it was already in view", () => {
    card("B").click();
    const scroller = container.querySelector(
      ".fn-board-scroller:not(.fn-overview)",
    );
    expect(scroller?.scrollTop).toBe(160);
  });

  it("adds an empty column from the outline, without closing or typing", () => {
    container
      .querySelector<HTMLElement>(".fn-overview .fn-add-column")
      ?.click();
    expect(headers()).toEqual(["Act One", "Column 2", "Column 3"]);
    expect(isOpen()).toBe(true);
    expect(board.isTyping).toBe(false);
    expect(onChange).toHaveBeenCalledTimes(1);
    board.undo();
    expect(text()).toBe(NOTE);
  });

  it("moves a held card to another column, as one undo step", () => {
    holdAndDrag("A", 200, 40);
    expect(text()).toBe(NOTE);
    touch("pointerup", document, 200, 40);
    expect(text()).toBe("# Act One\n## B %%orange%%\n#\n## A\n## C\n##\n");
    expect(isOpen()).toBe(true);
    expect(onChange).toHaveBeenCalledTimes(1);
    board.undo();
    expect(text()).toBe(NOTE);
    expect(cards()[0]?.textContent).toBe("A");
  });

  it("starts a new column past the last one", () => {
    holdAndDrag("A", 500, 40);
    expect(headers()).toEqual(["Act One", "Column 2", "Column 3"]);
    touch("pointerup", document, 500, 40);
    expect(text()).toBe("# Act One\n## B %%orange%%\n#\n## C\n##\n#\n\n## A\n");
  });

  it("puts a dragged card back on Escape, then closes on the next", () => {
    holdAndDrag("A", 200, 40);
    const escape = () =>
      container
        .querySelector(".fn-overview")
        ?.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
        );
    escape();
    expect(text()).toBe(NOTE);
    expect(isOpen()).toBe(true);
    escape();
    expect(isOpen()).toBe(false);
  });

  it("follows a change from elsewhere, dropping a drag in progress", () => {
    holdAndDrag("A", 200, 40);
    board.show(parseBoard("# New\n## Z\n"));
    touch("pointerup", document, 200, 40);
    expect(headers()).toEqual(["New"]);
    expect(cards().map((element) => element.textContent)).toEqual(["Z"]);
    expect(text()).toBe("# New\n## Z\n");
  });

  it.each([
    [
      "a new card",
      () => {
        board.addCard();
      },
    ],
    [
      "flip all",
      () => {
        board.flipAllCards();
      },
    ],
    [
      "another note",
      () => {
        board.load(parseBoard("## Other\n"));
      },
    ],
    [
      "its button",
      () => {
        board.toggleOverview();
      },
    ],
  ])("closes for %s", (_name, act) => {
    act();
    expect(isOpen()).toBe(false);
  });

  it("ignores the board's keys, so Delete can't remove a hidden card", () => {
    card("A").click();
    board.toggleOverview();
    for (const key of ["Delete", "n", "1"]) {
      container
        .querySelector(".fn-overview")
        ?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
    }
    expect(text()).toBe(NOTE);
  });
});
