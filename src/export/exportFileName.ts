const EXTENSION = "pdf";
const UNSAFE_CHARACTERS = /[\\/:*?"<>|#^[\]\p{Cc}]/gu;
const SPACES = /\s+/g;
const LEADING_DOTS = /^\.+/;
const MAX_NAME_BYTES = 150;
const UTF8 = new TextEncoder();

export function exportName(title: string, noteName: string): string {
  const name = title
    .replace(UNSAFE_CHARACTERS, " ")
    .replace(SPACES, " ")
    .trim()
    .replace(LEADING_DOTS, "")
    .trim();
  return shortened(name || noteName);
}

function shortened(name: string): string {
  if (byteLength(name) <= MAX_NAME_BYTES) return name;
  let cut = "";
  for (const character of name) {
    if (byteLength(cut + character) > MAX_NAME_BYTES) break;
    cut += character;
  }
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > cut.length / 2 ? cut.slice(0, lastSpace) : cut).trim();
}

function byteLength(text: string): number {
  return UTF8.encode(text).length;
}

export function exportPath(
  folder: string,
  name: string,
  date: Date,
  exists: (path: string) => boolean,
): string {
  const baseName = `${name} ${localIsoDate(date)}`;
  for (let copy = 1; ; copy++) {
    const suffix = copy === 1 ? "" : ` (${String(copy)})`;
    const path = joinPath(folder, `${baseName}${suffix}.${EXTENSION}`);
    if (!exists(path)) return path;
  }
}

export function localIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${String(date.getFullYear())}-${month}-${day}`;
}

function joinPath(folder: string, fileName: string): string {
  const trimmed = folder.replace(/^\/+|\/+$/g, "");
  return trimmed ? `${trimmed}/${fileName}` : fileName;
}
