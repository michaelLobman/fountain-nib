import { describe, expect, it } from "vitest";
import {
  exportName,
  exportPath,
  localIsoDate,
} from "../../src/export/exportFileName";

const DATE = new Date(2026, 11, 7, 23, 30);

describe("exportPath", () => {
  it("names the PDF after the note and the local date", () => {
    expect(exportPath("Scripts", "Heist", DATE, () => false)).toBe(
      "Scripts/Heist 2026-12-07.pdf",
    );
  });

  it("numbers later exports on the same day", () => {
    const taken = new Set([
      "Scripts/Heist 2026-12-07.pdf",
      "Scripts/Heist 2026-12-07 (2).pdf",
    ]);
    expect(
      exportPath("Scripts", "Heist", DATE, (path) => taken.has(path)),
    ).toBe("Scripts/Heist 2026-12-07 (3).pdf");
  });

  it.each(["", "/"])("handles the vault root (%j)", (folder) => {
    expect(exportPath(folder, "Heist", DATE, () => false)).toBe(
      "Heist 2026-12-07.pdf",
    );
  });
});

describe("exportName", () => {
  it("uses the script's title", () => {
    expect(exportName("THE DRAWER", "draft 3")).toBe("THE DRAWER");
  });

  it.each([
    ["Act 1: The Drawer", "Act 1 The Drawer"],
    ["Who/What? <Why>", "Who What Why"],
    ['"Room #4B" [Draft] ^1 | b\\c *', "Room 4B Draft 1 b c"],
    ["..hidden", "hidden"],
    ["  spaced   out\tname ", "spaced out name"],
  ])("makes %j safe as a file name", (title, name) => {
    expect(exportName(title, "note")).toBe(name);
  });

  it.each(["", "  ", "///", "..."])(
    "falls back to the note's name for %j",
    (title) => {
      expect(exportName(title, "Heist")).toBe("Heist");
    },
  );
});

describe("localIsoDate", () => {
  it("pads month and day", () => {
    expect(localIsoDate(new Date(2027, 0, 5))).toBe("2027-01-05");
  });
});
