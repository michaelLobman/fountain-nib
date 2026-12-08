import { datamuseUrl, parseDatamuseResponse } from "./datamuse";
import type { DatamuseWord } from "./datamuse";
import { toSections } from "./sections";
import type { MenuSection } from "./sections";
import { baseOfThirdPerson } from "./verbForms";

export type FetchJson = (url: string) => Promise<unknown>;

export type SynonymLookup = (query: string) => Promise<MenuSection[]>;

export const LOOKUP_TIMEOUT_MS = 5000;

export class LookupTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Datamuse didn’t answer within ${String(timeoutMs / 1000)} seconds`);
    this.name = "LookupTimeoutError";
  }
}

export function createSynonymLookup(
  fetchJson: FetchJson,
  timeoutMs = LOOKUP_TIMEOUT_MS,
): SynonymLookup {
  const cache = new Map<string, Promise<DatamuseWord[]>>();
  const meansLike = (query: string): Promise<DatamuseWord[]> => {
    const cached = cache.get(query);
    if (cached) return cached;
    const request = withTimeout(fetchJson(datamuseUrl(query)), timeoutMs).then(
      parseDatamuseResponse,
    );
    cache.set(query, request);
    request.catch(() => cache.delete(query));
    return request;
  };

  return async (text) => {
    const query = text.trim().replace(/\s+/g, " ").toLowerCase();
    const base = baseOfThirdPerson(query);
    const [words, verbSense, baseWords] = await Promise.all([
      meansLike(query),
      base === null ? null : meansLike(`to ${base}`),
      base === null ? null : meansLike(base),
    ]);
    return toSections({
      query,
      words,
      thirdPerson:
        base === null || verbSense === null || baseWords === null
          ? null
          : { base, verbSense, baseWords },
    });
  };
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new LookupTimeoutError(timeoutMs));
    }, timeoutMs);
  });
  return Promise.race([promise, timeout]).finally(() => {
    clearTimeout(timer);
  });
}
