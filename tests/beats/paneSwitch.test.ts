import { describe, expect, it } from "vitest";
import { paneSwitch } from "../../src/beats/paneSwitch";
import type { Pane } from "../../src/beats/paneSwitch";

const READ_BOARD_NOTE: Pane = {
  view: "text",
  isBeatsNote: true,
  propertiesRead: true,
  textChosen: false,
};

describe("paneSwitch", () => {
  describe("in the text view", () => {
    it("shows a board note as a board", () => {
      expect(paneSwitch(READ_BOARD_NOTE)).toBe("show-board");
    });

    it("leaves a board note as text where Show as text was pressed", () => {
      expect(paneSwitch({ ...READ_BOARD_NOTE, textChosen: true })).toBe("none");
    });

    it("forgets Show as text once the note stops being a board", () => {
      expect(
        paneSwitch({
          ...READ_BOARD_NOTE,
          isBeatsNote: false,
          textChosen: true,
        }),
      ).toBe("forget-text");
    });

    it("keeps Show as text while the note's properties aren't read yet", () => {
      expect(
        paneSwitch({
          view: "text",
          isBeatsNote: false,
          propertiesRead: false,
          textChosen: true,
        }),
      ).toBe("none");
    });

    it("leaves other notes alone", () => {
      expect(paneSwitch({ ...READ_BOARD_NOTE, isBeatsNote: false })).toBe(
        "none",
      );
    });
  });

  describe("on a board", () => {
    const board: Pane = { ...READ_BOARD_NOTE, view: "board" };

    it("stays a board while the note is one", () => {
      expect(paneSwitch(board)).toBe("none");
    });

    it("goes back to text once the note stops being a board", () => {
      expect(paneSwitch({ ...board, isBeatsNote: false })).toBe("show-text");
    });

    it("waits for the note's properties to be read before going back", () => {
      expect(
        paneSwitch({ ...board, isBeatsNote: false, propertiesRead: false }),
      ).toBe("none");
    });
  });
});
