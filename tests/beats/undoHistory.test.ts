import { describe, expect, it } from "vitest";
import { UndoHistory } from "../../src/beats/undoHistory";

describe("UndoHistory", () => {
  it("gives back states last first", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.record(2);
    expect(history.takeLast()).toBe(2);
    expect(history.takeLast()).toBe(1);
    expect(history.canUndo).toBe(false);
  });

  it("forgets the oldest state past its limit", () => {
    const history = new UndoHistory<number>(2);
    [1, 2, 3].forEach((state) => {
      history.record(state);
    });
    expect([
      history.takeLast(),
      history.takeLast(),
      history.takeLast(),
    ]).toEqual([3, 2, undefined]);
  });

  it("forgets everything when cleared", () => {
    const history = new UndoHistory<number>();
    history.record(1);
    history.clear();
    expect(history.takeLast()).toBeUndefined();
  });
});
