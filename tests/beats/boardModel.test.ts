import { beforeEach, describe, expect, it } from "vitest";
import { BoardModel } from "../../src/beats/boardModel";
import { parseBoard, writeBoard } from "../../src/beats/boardText";

const NOTE = "# Act One\n## A\n## B\n# Act Two\n## C\n";

let model: BoardModel;

beforeEach(() => {
  model = new BoardModel();
  model.load(parseBoard(NOTE));
});

function text(): string {
  return writeBoard(model.contents());
}

function idOf(title: string): string {
  const entry = model.cards().find(({ item }) => item.title === title);
  if (!entry) throw new Error(`No card titled ${title}`);
  return entry.id;
}

describe("BoardModel", () => {
  it("moves a card to another column, and undoes and redoes it", () => {
    const moved = "# Act One\n## B\n# Act Two\n## C\n## A\n";
    model.reorder(model.withCardAt(idOf("A"), { column: 1, index: 1 }));
    expect(text()).toBe(moved);
    expect(model.undo()).toBe(true);
    expect(text()).toBe(NOTE);
    expect(model.redo()).toBe(true);
    expect(text()).toBe(moved);
  });

  it("records no step when the order is the same", () => {
    expect(model.reorder([...model.entries])).toBe(false);
    expect(model.canUndo).toBe(false);
  });

  it("doesn't change the board when a move is only previewed", () => {
    model.withCardAt(idOf("A"), { column: 1, index: 0 });
    expect(text()).toBe(NOTE);
  });

  it("makes a typing session one undo step", () => {
    const id = idOf("A");
    model.startTyping(id);
    model.typeInCard(id, { title: "A1", description: "" });
    model.typeInCard(id, { title: "A12", description: "" });
    model.finishTyping();
    expect(model.card(id)?.title).toBe("A12");
    model.undo();
    expect(text()).toBe(NOTE);
    expect(model.canUndo).toBe(false);
  });

  it("says whether typing survived a change from elsewhere", () => {
    model.startTyping(idOf("A"));
    expect(model.show(parseBoard(`Intro\n${NOTE}`)).keptTyping).toBe(true);
    expect(model.show(parseBoard("## Other\n")).keptTyping).toBe(false);
    expect(model.typingId).toBeNull();
  });
});
