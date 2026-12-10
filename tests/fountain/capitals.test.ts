import { describe, expect, it } from "vitest";
import {
  capitalizationSummary,
  capitalizeScript,
  capitalizedLine,
} from "../../src/fountain/capitals";
import { classifyScript } from "../../src/fountain/classify";

function capitalizedAt(text: string, lineNumber: number): string | null {
  const lines = text.split("\n");
  return capitalizedLine(
    classifyScript(lines),
    lineNumber - 1,
    lines[lineNumber - 1] ?? "",
  );
}

describe("capitalizedLine", () => {
  it("capitalizes a scene heading", () => {
    expect(capitalizedAt("\nint. office - night\n", 2)).toBe(
      "INT. OFFICE - NIGHT",
    );
  });

  it("capitalizes a forced scene heading", () => {
    expect(capitalizedAt("\n.flashback\n", 2)).toBe(".FLASHBACK");
  });

  it("leaves a sentence starting with Fade in as typed", () => {
    expect(
      capitalizeScript(["Mara sits.", "Fade in the music slowly.", ""]),
    ).toEqual([]);
  });

  it("capitalizes transitions and FADE IN", () => {
    expect(capitalizedAt("Action.\n\ncut to:\n", 3)).toBe("CUT TO:");
    expect(capitalizedAt("fade in:\n", 1)).toBe("FADE IN:");
  });

  it("capitalizes a known name waiting for dialogue, extension included", () => {
    expect(capitalizedAt("MIKE\nHi.\n\nMike (v.o.)\n", 4)).toBe("MIKE (V.O.)");
  });

  it("capitalizes a known name with dialogue under it", () => {
    expect(capitalizedAt("MIKE\nHi.\n\nmike\nBye.", 4)).toBe("MIKE");
  });

  it("leaves an unknown lowercase name as action", () => {
    expect(capitalizedAt("\nMike\n", 2)).toBeNull();
  });

  it("leaves a forced name in its own case", () => {
    expect(capitalizedAt("\n@McCLANE\n", 2)).toBeNull();
  });

  it("leaves action and dialogue alone", () => {
    expect(capitalizedAt("MIKE\nhi there.\n", 2)).toBeNull();
    expect(capitalizedAt("\nMike walks in.\n", 2)).toBeNull();
  });

  it("returns null when the line is already in capitals", () => {
    expect(capitalizedAt("\nINT. OFFICE\n", 2)).toBeNull();
  });

  it("keeps tags and footnotes as typed, but capitalizes a room number", () => {
    expect(
      capitalizedAt("\nint. apartment #4b - night #rewrite ^[check] [^1]\n", 2),
    ).toBe("INT. APARTMENT #4B - NIGHT #rewrite ^[check] [^1]");
    expect(capitalizedAt("\nint. apartment #b - night\n", 2)).toBe(
      "INT. APARTMENT #B - NIGHT",
    );
  });

  it("keeps comments, boneyard, links, and code as typed", () => {
    expect(
      capitalizedAt(
        "\nint. office %% note %% /* old */ [[Mike's place]] [map](https://x.io/a) `c`\n",
        2,
      ),
    ).toBe(
      "INT. OFFICE %% note %% /* old */ [[Mike's place]] [MAP](https://x.io/a) `c`",
    );
  });
});

describe("capitalizeScript", () => {
  it("capitalizes every heading, transition, and character name in the note", () => {
    const script = [
      "---",
      "fountain: true",
      "---",
      "int. office - night",
      "",
      "MIKE",
      "hi.",
      "",
      "mike (v.o.)",
      "bye.",
      "",
      "cut to:",
      "",
      "@McCLANE",
      "Yippee.",
    ];
    expect(capitalizeScript(script)).toEqual([
      { index: 3, element: "sceneHeading", text: "INT. OFFICE - NIGHT" },
      { index: 8, element: "character", text: "MIKE (V.O.)" },
      { index: 11, element: "transition", text: "CUT TO:" },
    ]);
  });

  it("capitalizes the endings, THE END included", () => {
    expect(
      capitalizeScript(["Mara leaves.", "", "fade out.", "", "The end."]),
    ).toEqual([
      { index: 2, element: "transition", text: "FADE OUT." },
      { index: 4, element: "transition", text: "THE END." },
    ]);
  });

  it("leaves a lowercase name with nothing under it as action", () => {
    expect(capitalizeScript(["MIKE", "Hi.", "", "mike"])).toEqual([]);
  });
});

describe("capitalizationSummary", () => {
  it("counts each kind of line changed, in singular or plural", () => {
    expect(
      capitalizationSummary([
        { index: 1, element: "sceneHeading", text: "INT. A" },
        { index: 3, element: "character", text: "MARA" },
        { index: 7, element: "character", text: "JO" },
      ]),
    ).toBe("Capitalized 1 scene heading, 2 character names. Undo to revert.");
  });

  it("says so when nothing needed changing", () => {
    expect(capitalizationSummary([])).toBe(
      "Scene headings, transitions, and character names are already in capitals.",
    );
  });
});
