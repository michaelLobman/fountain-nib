export function matchCase(original: string, replacement: string): string {
  const letters = original.replace(/\P{L}/gu, "");
  if (letters.length === 0) return replacement;
  if (letters.length > 1 && isAllCaps(letters)) {
    return replacement.toUpperCase();
  }
  return isUpperCase(letters.charAt(0))
    ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
    : replacement;
}

function isAllCaps(letters: string): boolean {
  return letters === letters.toUpperCase() && letters !== letters.toLowerCase();
}

function isUpperCase(letter: string): boolean {
  return letter !== letter.toLowerCase();
}
