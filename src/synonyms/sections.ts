import type { DatamuseWord } from "./datamuse";
import { canBeVerb, isSynonym, primaryPartOfSpeech } from "./partOfSpeech";
import type { PartOfSpeech } from "./partOfSpeech";
import { isInflectedVerb, thirdPerson } from "./verbForms";

export interface MenuSection {
  readonly label: string;
  readonly words: readonly string[];
}

export interface LookupResults {
  readonly query: string;
  readonly words: readonly DatamuseWord[];
  readonly thirdPerson: {
    readonly base: string;
    readonly verbSense: readonly DatamuseWord[];
    readonly baseWords: readonly DatamuseWord[];
  } | null;
}

export const MAX_SECTION_WORDS = 20;
export const MIN_SECTION_WORDS = 2;

const LABELS: Readonly<Record<PartOfSpeech, string>> = {
  verb: "Verbs",
  noun: "Nouns",
  adjective: "Adjectives",
  adverb: "Adverbs",
};

const FORM_ENDINGS = ["s", "es", "d", "ed", "ing", "e", "in", "'s"];

interface Candidate {
  readonly word: string;
  readonly partOfSpeech: PartOfSpeech;
}

export function toSections(results: LookupResults): MenuSection[] {
  const verbSense =
    results.thirdPerson?.verbSense.filter(
      (entry) => isSynonym(entry.tags) && canBeVerb(entry.tags),
    ) ?? [];
  const candidates = [
    ...verbSense.map((entry) => ({
      word: entry.word,
      partOfSpeech: "verb" as const,
    })),
    ...classify(results.thirdPerson?.baseWords ?? []).filter(
      (candidate) => candidate.partOfSpeech === "verb",
    ),
    ...classify(results.words),
  ];
  const sections = groupBySection(
    candidates,
    [results.query, results.thirdPerson?.base ?? results.query],
    results.thirdPerson !== null,
  );
  return sectionOrder(results, verbSense.length > 0)
    .map((partOfSpeech) => ({
      label: LABELS[partOfSpeech],
      words: (sections.get(partOfSpeech) ?? []).slice(0, MAX_SECTION_WORDS),
    }))
    .filter((section) => section.words.length >= MIN_SECTION_WORDS);
}

function classify(words: readonly DatamuseWord[]): Candidate[] {
  return words.flatMap((entry) => {
    const partOfSpeech = primaryPartOfSpeech(entry.tags);
    return partOfSpeech ? [{ word: entry.word, partOfSpeech }] : [];
  });
}

function groupBySection(
  candidates: readonly Candidate[],
  lookedUp: readonly string[],
  asThirdPerson: boolean,
): Map<PartOfSpeech, string[]> {
  const sections = new Map<PartOfSpeech, string[]>();
  const seen = new Set<string>();
  for (const { word, partOfSpeech } of candidates) {
    const key = normalize(word);
    if (seen.has(key)) continue;
    if (lookedUp.some((text) => isFormOf(key, normalize(text)))) continue;
    if (partOfSpeech === "verb" && isInflectedVerb(key)) continue;
    seen.add(key);
    const shown =
      partOfSpeech === "verb" && asThirdPerson ? thirdPerson(word) : word;
    const section = sections.get(partOfSpeech) ?? [];
    section.push(shown);
    sections.set(partOfSpeech, section);
  }
  return sections;
}

function sectionOrder(
  results: LookupResults,
  hasVerbSense: boolean,
): PartOfSpeech[] {
  const order: PartOfSpeech[] = hasVerbSense ? ["verb"] : [];
  for (const candidate of classify(results.words)) {
    if (!order.includes(candidate.partOfSpeech)) {
      order.push(candidate.partOfSpeech);
    }
  }
  if (!order.includes("verb")) order.push("verb");
  return order;
}

function normalize(text: string): string {
  return text.trim().replace(/\s+/g, " ").toLowerCase();
}

function isFormOf(word: string, lookedUp: string): boolean {
  const a = firstWord(word);
  const b = firstWord(lookedUp);
  const [shorter, longer] = a.length <= b.length ? [a, b] : [b, a];
  return (
    longer.startsWith(shorter) &&
    ["", ...FORM_ENDINGS].includes(longer.slice(shorter.length))
  );
}

function firstWord(text: string): string {
  return text.split(" ")[0] ?? text;
}
