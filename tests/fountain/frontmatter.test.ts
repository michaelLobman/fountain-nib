import { describe, expect, it } from "vitest";
import { parseFrontmatter } from "../../src/fountain/frontmatter";

const returning = (value: unknown) => (): unknown => value;

describe("parseFrontmatter", () => {
  it("returns the parsed properties", () => {
    expect(parseFrontmatter("title: X", returning({ title: "X" }))).toEqual({
      title: "X",
    });
  });

  it("passes the YAML to the parser", () => {
    const seen: string[] = [];
    parseFrontmatter("title: X", (yaml) => {
      seen.push(yaml);
      return {};
    });
    expect(seen).toEqual(["title: X"]);
  });

  it.each([
    ["empty frontmatter", null],
    ["a list", ["a", "b"]],
    ["a plain value", "just text"],
  ])("gives nothing for %s", (_reason, value) => {
    expect(parseFrontmatter("", returning(value))).toBeUndefined();
  });

  it("gives nothing when the YAML can't be parsed", () => {
    expect(
      parseFrontmatter("title: [", () => {
        throw new Error("bad YAML");
      }),
    ).toBeUndefined();
  });
});
