import { describe, expect, it } from "vitest";
import { toStyledRuns } from "../../src/export/inlineText";
import type { StyledRun } from "../../src/export/styledText";

function describeRuns(text: string): string[] {
  return toStyledRuns(text).map(describeRun);
}

function describeRun({ text, style }: StyledRun): string {
  const flags = [
    style.bold ? "b" : "",
    style.italic ? "i" : "",
    style.underline ? "u" : "",
  ].join("");
  return flags ? `${flags}:${text}` : text;
}

describe("toStyledRuns: emphasis", () => {
  it.each([
    ["plain text", "Mara waits.", ["Mara waits."]],
    ["italic", "She *never* lies.", ["She ", "i:never", " lies."]],
    ["bold", "**STOP**", ["b:STOP"]],
    ["bold italic", "***now***", ["bi:now"]],
    ["underline", "_gone_", ["u:gone"]],
    ["underlined bold", "_**loud**_", ["bu:loud"]],
    ["italic inside bold", "**a *b* c**", ["b:a ", "bi:b", "b: c"]],
    ["bold inside italic", "*a **b** c*", ["i:a ", "bi:b", "i: c"]],
    ["two spans", "*one* and *two*", ["i:one", " and ", "i:two"]],
  ])("styles %s", (_reason, text, expected) => {
    expect(describeRuns(text)).toEqual(expected);
  });

  it.each([
    ["a lone asterisk", "5 * 3", ["5 * 3"]],
    ["a space inside the markers", "* not *", ["* not *"]],
    ["snake_case", "snake_case_name", ["snake_case_name"]],
  ])("leaves %s alone", (_reason, text, expected) => {
    expect(describeRuns(text)).toEqual(expected);
  });

  it("prints escaped markers literally", () => {
    expect(describeRuns("\\*not\\* \\_this\\_")).toEqual(["*not* _this_"]);
  });
});

describe("toStyledRuns: links and embeds", () => {
  it.each([
    ["a wiki link", "Call [[Mara]] now.", "Call Mara now."],
    ["an aliased link", "See [[Mara Quinn|Mara]].", "See Mara."],
    ["a Markdown link", "A [song](https://x.io) plays.", "A song plays."],
    ["an embed", "Look. ![[photo.png]] Gone.", "Look. Gone."],
    ["an image", "![poster](poster.jpg)", ""],
  ])("prints %s as plain text", (_reason, text, expected) => {
    expect(describeRuns(text).join("")).toBe(expected);
  });

  it("expands tabs", () => {
    expect(describeRuns("a\tb")).toEqual(["a    b"]);
  });
});
