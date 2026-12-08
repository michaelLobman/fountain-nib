import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LookupTimeoutError,
  createSynonymLookup,
} from "../../src/synonyms/lookup";

const RESPONSES: Record<string, unknown> = {
  look: [
    { word: "view", tags: ["syn", "v", "n"] },
    { word: "glance", tags: ["v"] },
  ],
  looks: [
    { word: "visage", tags: ["n"] },
    { word: "mien", tags: ["n"] },
  ],
  "to look": [
    { word: "watch", tags: ["syn", "v"] },
    { word: "observe", tags: ["syn", "v"] },
  ],
};

function fakeDatamuse() {
  return vi.fn((url: string) => {
    const query = new URL(url).searchParams.get("ml") ?? "";
    return Promise.resolve(RESPONSES[query] ?? []);
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe("createSynonymLookup", () => {
  it("looks up a plain word once", async () => {
    const fetchJson = fakeDatamuse();
    const lookup = createSynonymLookup(fetchJson);
    await expect(lookup("look")).resolves.toEqual([
      { label: "Verbs", words: ["view", "glance"] },
    ]);
    expect(fetchJson).toHaveBeenCalledTimes(1);
    expect(fetchJson).toHaveBeenCalledWith(
      expect.stringContaining("api.datamuse.com/words?ml=look"),
    );
  });

  it("also looks up the verb meaning of a third-person word", async () => {
    const fetchJson = fakeDatamuse();
    const lookup = createSynonymLookup(fetchJson);
    await expect(lookup("Looks")).resolves.toEqual([
      { label: "Verbs", words: ["watches", "observes", "views", "glances"] },
      { label: "Nouns", words: ["visage", "mien"] },
    ]);
    expect(fetchJson).toHaveBeenCalledTimes(3);
  });

  it("asks once per query, ignoring case and spacing", async () => {
    const fetchJson = fakeDatamuse();
    const lookup = createSynonymLookup(fetchJson);
    await lookup("Look");
    await lookup(" look ");
    await lookup("looks");
    expect(fetchJson).toHaveBeenCalledTimes(3);
  });

  it("forgets failures so they can be retried", async () => {
    const fetchJson = vi
      .fn<(url: string) => Promise<unknown>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(RESPONSES.look);
    const lookup = createSynonymLookup(fetchJson);
    await expect(lookup("look")).rejects.toThrow("offline");
    await expect(lookup("look")).resolves.toHaveLength(1);
  });

  it("rejects a malformed response", async () => {
    const lookup = createSynonymLookup(() => Promise.resolve("busy"));
    await expect(lookup("look")).rejects.toThrow(/unexpected response/);
  });

  it("gives up after the timeout", async () => {
    vi.useFakeTimers();
    const lookup = createSynonymLookup(
      () => new Promise<unknown>(() => undefined),
      5000,
    );
    const assertion = expect(lookup("look")).rejects.toBeInstanceOf(
      LookupTimeoutError,
    );
    await vi.advanceTimersByTimeAsync(5000);
    await assertion;
  });
});
