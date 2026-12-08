export const DATAMUSE_ENDPOINT = "https://api.datamuse.com/words";

const RESULTS_TO_REQUEST = 100;

export interface DatamuseWord {
  readonly word: string;
  readonly tags: readonly string[];
}

export function datamuseUrl(query: string): string {
  const params = new URLSearchParams({
    ml: query,
    max: String(RESULTS_TO_REQUEST),
    md: "p",
  });
  return `${DATAMUSE_ENDPOINT}?${params.toString()}`;
}

export function parseDatamuseResponse(json: unknown): DatamuseWord[] {
  if (!Array.isArray(json)) {
    throw new Error("Datamuse sent an unexpected response");
  }
  return json.flatMap((entry: unknown) => {
    if (!isRecord(entry)) return [];
    const { word, tags } = entry;
    if (typeof word !== "string" || word.trim() === "") return [];
    return [
      {
        word: word.trim(),
        tags: Array.isArray(tags)
          ? tags.filter((tag): tag is string => typeof tag === "string")
          : [],
      },
    ];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
