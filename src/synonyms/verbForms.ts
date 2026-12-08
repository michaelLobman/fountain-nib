const VOWEL = /[aeiouy]/;
const ES_ENDINGS = ["sses", "shes", "ches", "xes", "zzes", "oes"];
const NOT_THIRD_PERSON_ENDINGS = ["ss", "us", "is"];
const INFLECTION_ENDINGS = ["ing", "ed"];
const IRREGULAR_PAST = new Set([
  "ate",
  "beat",
  "became",
  "began",
  "bent",
  "bit",
  "blew",
  "bought",
  "broke",
  "brought",
  "built",
  "came",
  "caught",
  "chose",
  "clung",
  "crept",
  "dealt",
  "did",
  "drank",
  "drew",
  "drove",
  "dug",
  "fell",
  "felt",
  "fled",
  "flew",
  "flung",
  "fought",
  "found",
  "froze",
  "gave",
  "got",
  "grew",
  "had",
  "heard",
  "held",
  "hid",
  "hung",
  "kept",
  "knelt",
  "knew",
  "laid",
  "leapt",
  "led",
  "left",
  "lent",
  "lost",
  "made",
  "meant",
  "met",
  "paid",
  "ran",
  "rang",
  "rode",
  "rose",
  "said",
  "sang",
  "sank",
  "sat",
  "saw",
  "sent",
  "shook",
  "shot",
  "slept",
  "slid",
  "slung",
  "sold",
  "sought",
  "spat",
  "spent",
  "spoke",
  "sprang",
  "stood",
  "stole",
  "struck",
  "stuck",
  "stung",
  "swam",
  "swept",
  "swore",
  "swung",
  "taught",
  "thought",
  "threw",
  "told",
  "took",
  "tore",
  "understood",
  "was",
  "went",
  "were",
  "woke",
  "won",
  "wore",
  "wove",
  "wrote",
  "wrung",
]);

export function baseOfThirdPerson(phrase: string): string | null {
  const [first = "", ...rest] = phrase.split(" ");
  const base = baseOfThirdPersonWord(first.toLowerCase());
  return base === null ? null : [base, ...rest].join(" ");
}

function baseOfThirdPersonWord(word: string): string | null {
  if (word.length < 4 || !word.endsWith("s")) return null;
  if (NOT_THIRD_PERSON_ENDINGS.some((ending) => word.endsWith(ending))) {
    return null;
  }
  if (word.endsWith("ies") && word.length > 4) return `${word.slice(0, -3)}y`;
  if (ES_ENDINGS.some((ending) => word.endsWith(ending))) {
    return word.slice(0, -2);
  }
  return word.slice(0, -1);
}

export function thirdPerson(phrase: string): string {
  const [first = "", ...rest] = phrase.split(" ");
  return [thirdPersonWord(first), ...rest].join(" ");
}

function thirdPersonWord(verb: string): string {
  if (verb === "be") return "is";
  if (verb === "have") return "has";
  if (/[^aeiou]y$/.test(verb)) return `${verb.slice(0, -1)}ies`;
  if (/(s|sh|ch|x|z|o)$/.test(verb)) return `${verb}es`;
  return `${verb}s`;
}

export function isInflectedVerb(word: string): boolean {
  if (word.includes(" ")) return false;
  if (IRREGULAR_PAST.has(word)) return true;
  if (baseOfThirdPersonWord(word) !== null) return true;
  if (word.endsWith("eed")) return false;
  return INFLECTION_ENDINGS.some((ending) => {
    if (!word.endsWith(ending)) return false;
    const stem = word.slice(0, -ending.length);
    return stem.length >= 3 && VOWEL.test(stem);
  });
}
