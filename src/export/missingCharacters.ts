const CHARACTERS_SHOWN = 10;

export function missingCharactersWarning(
  noteName: string,
  characters: readonly string[],
): string {
  const shown = characters.slice(0, CHARACTERS_SHOWN).join(" ");
  const more = characters.length - CHARACTERS_SHOWN;
  const list = more > 0 ? `${shown} and ${String(more)} more` : shown;
  return (
    `“${noteName}” was exported, but Courier Prime has no ${list}. ` +
    `They print as empty boxes.`
  );
}
