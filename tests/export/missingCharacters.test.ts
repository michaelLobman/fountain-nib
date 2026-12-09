import { describe, expect, it } from "vitest";
import { missingCharactersWarning } from "../../src/export/missingCharacters";

describe("missingCharactersWarning", () => {
  it("names each missing character", () => {
    expect(missingCharactersWarning("Pilot", ["→", "λ"])).toBe(
      "“Pilot” was exported, but Courier Prime has no → λ. They print as empty boxes.",
    );
  });

  it("names the first ten and counts the rest", () => {
    const characters = Array.from("αβγδεζηθικλμ");
    expect(missingCharactersWarning("Pilot", characters)).toContain(
      "no α β γ δ ε ζ η θ ι κ and 2 more.",
    );
  });
});
