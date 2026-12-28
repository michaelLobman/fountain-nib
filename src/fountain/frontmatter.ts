import type { Frontmatter } from "./noteProperties";

export function parseFrontmatter(
  yaml: string,
  parse: (yaml: string) => unknown,
): Frontmatter | undefined {
  try {
    const parsed = parse(yaml);
    return isFrontmatter(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function isFrontmatter(value: unknown): value is Frontmatter {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
