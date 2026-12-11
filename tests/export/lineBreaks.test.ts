import { describe, expect, it } from "vitest";
import { canBreakBefore } from "../../src/export/lineBreaks";

function markBreaks(text: string): string {
  let marked = "";
  for (let index = 0; index < text.length; index++) {
    if (canBreakBefore(text, index)) marked += "|";
    marked += text.charAt(index);
  }
  return marked;
}

const CHROMIUM_BREAKS = [
  "click-|clack",
  "father-|in-|law",
  "1990-|1995",
  "a-|5",
  "5-|a",
  "é-|é",
  "won't-|-|say",
  "won't-|-|-|say",
  "won't|—|say",
  "won’t|—|say",
  "“quoted|—|words”",
  "(beat)|—|then",
  "end.|—",
  "“Go|—”",
  "—|Wait",
  "a|——|b",
  "a|—|(b",
  "a|—”b",
  "a|—)b",
  "a|—.b",
  "a’—|b",
  "“—|ab",
  "(—|ab",
  "a–|b",
  "a–-|b",
  "a|—-|b",
  "a-|—|b",
  "a-|(b",
  "wait…|what",
  "a…|—|b",
  "a-…|b",
  "a?|b",
  "a?|5",
  "a?|-|b",
  "-5",
  "-|say",
  "-|-|say",
  "a-”b",
  "a-)b",
  "a-.b",
  "a-“b",
  "a-$b",
  "a…”b",
  "a?”b",
  "what?!no",
  "hey!what",
  "and/or",
  "wait...what",
  "INT./EXT.",
  "(V.O.)",
  "10:30pm",
];

describe("canBreakBefore", () => {
  it.each(CHROMIUM_BREAKS)("breaks %s where Chromium does", (marked) => {
    expect(markBreaks(marked.replaceAll("|", ""))).toBe(marked);
  });

  it("never breaks at a space, which wrapping handles itself", () => {
    expect(markBreaks("a - b — c")).toBe("a - b — c");
  });
});
