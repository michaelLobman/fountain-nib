import { describe, expect, it } from "vitest";
import {
  DATAMUSE_ENDPOINT,
  datamuseUrl,
  parseDatamuseResponse,
} from "../../src/synonyms/datamuse";

describe("datamuseUrl", () => {
  it("asks for words that mean the same", () => {
    const url = new URL(datamuseUrl("look"));
    expect(`${url.origin}${url.pathname}`).toBe(DATAMUSE_ENDPOINT);
    expect(url.searchParams.get("ml")).toBe("look");
    expect(url.searchParams.get("md")).toBe("p");
    expect(Number(url.searchParams.get("max"))).toBeGreaterThan(18);
  });

  it("encodes phrases and special characters", () => {
    const url = new URL(datamuseUrl("take care & go"));
    expect(url.searchParams.get("ml")).toBe("take care & go");
    expect(url.searchParams.getAll("ml")).toHaveLength(1);
  });
});

describe("parseDatamuseResponse", () => {
  it("keeps words and tags in order", () => {
    expect(
      parseDatamuseResponse([
        { word: "appear", score: 1, tags: ["syn", "v"] },
        { word: "stare", score: 2, tags: ["n"] },
      ]),
    ).toEqual([
      { word: "appear", tags: ["syn", "v"] },
      { word: "stare", tags: ["n"] },
    ]);
  });

  it("treats missing or malformed tags as none", () => {
    expect(
      parseDatamuseResponse([
        { word: "gaze" },
        { word: "peer", tags: "syn" },
        { word: "peek", tags: ["n", 3] },
      ]),
    ).toEqual([
      { word: "gaze", tags: [] },
      { word: "peer", tags: [] },
      { word: "peek", tags: ["n"] },
    ]);
  });

  it("skips entries without a word", () => {
    expect(
      parseDatamuseResponse([null, 5, {}, { word: "" }, { word: " glance " }]),
    ).toEqual([{ word: "glance", tags: [] }]);
  });

  it("rejects a response that isn't a list", () => {
    expect(() => parseDatamuseResponse({ error: "busy" })).toThrow(
      /unexpected response/,
    );
  });
});
