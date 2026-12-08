export type PartOfSpeech = "verb" | "noun" | "adjective" | "adverb";

const TAGS: ReadonlyMap<string, PartOfSpeech> = new Map([
  ["v", "verb"],
  ["n", "noun"],
  ["adj", "adjective"],
  ["adv", "adverb"],
]);

const SYNONYM_TAG = "syn";

export function primaryPartOfSpeech(
  tags: readonly string[],
): PartOfSpeech | null {
  for (const tag of tags) {
    const partOfSpeech = TAGS.get(tag);
    if (partOfSpeech) return partOfSpeech;
  }
  return null;
}

export function canBeVerb(tags: readonly string[]): boolean {
  return tags.includes("v");
}

export function isSynonym(tags: readonly string[]): boolean {
  return tags.includes(SYNONYM_TAG);
}
