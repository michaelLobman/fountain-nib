const EXTENSION = "pdf";
const UNSAFE_CHARACTERS = /[\\/:*?"<>|#^[\]\p{Cc}]/gu;
const SPACES = /\s+/g;
const LEADING_DOTS = /^\.+/;

export function exportName(title: string, noteName: string): string {
  const name = title
    .replace(UNSAFE_CHARACTERS, " ")
    .replace(SPACES, " ")
    .trim()
    .replace(LEADING_DOTS, "")
    .trim();
  return name || noteName;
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
