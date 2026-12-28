import { describe, expect, it } from "vitest";
import { UndoHistory } from "../../src/beats/undoHistory";

describe("UndoHistory", () => {
  it("gives back states last first", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.record(2);
    expect(history.undo(3)).toBe(2);
    expect(history.undo(2)).toBe(1);
    expect(history.canUndo).toBe(false);
  });

  it("forgets the oldest state past its limit", () => {
    const history = new UndoHistory<number>(2);
    [1, 2, 3].forEach((state) => {
      history.record(state);
    });
    expect([history.undo(4), history.undo(3), history.undo(2)]).toEqual([
      3,
      2,
      undefined,
    ]);
  });

  it("forgets everything when cleared", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.undo(2);
    history.clear();
    expect(history.undo(2)).toBeUndefined();
    expect(history.redo(2)).toBeUndefined();
  });

  it("redoes what was undone, and undoes it again", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.record(2);
    expect(history.undo(3)).toBe(2);
    expect(history.undo(2)).toBe(1);
    expect(history.redo(1)).toBe(2);
    expect(history.redo(2)).toBe(3);
    expect(history.canRedo).toBe(false);
    expect(history.undo(3)).toBe(2);
  });

  it("forgets what was undone once a new step is recorded", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.undo(2);
    history.record(1);
    expect(history.canRedo).toBe(false);
    expect(history.redo(5)).toBeUndefined();
  });

  it("does nothing when there's nothing to undo or redo", () => {
    const history = new UndoHistory<number>();
    expect(history.undo(1)).toBeUndefined();
    expect(history.redo(1)).toBeUndefined();
    expect(history.canUndo).toBe(false);
    expect(history.canRedo).toBe(false);
  });

  it("changes undone states too", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.undo(2);
    history.update((state) => state * 10);
    expect(history.redo(1)).toBe(20);
  });
});
