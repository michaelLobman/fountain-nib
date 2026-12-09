import { isForcedCharacter } from "./classify";
import type { ClassifiedLine, LineKind } from "./classify";

const LINE_CLASSES: Partial<Record<LineKind, readonly string[]>> = {
  titlePage: ["fn-title-page"],
  sceneHeading: ["fn-scene-heading"],
  character: ["fn-character", "fn-uppercase"],
  dialogue: ["fn-dialogue"],
  parenthetical: ["fn-parenthetical"],
  transition: ["fn-transition"],
  fadeIn: ["fn-transition", "fn-fade-in"],
  centered: ["fn-centered"],
  pageBreak: ["fn-page-break"],
};

const FORCED_CHARACTER_CLASSES: readonly string[] = ["fn-character"];

export function lineClasses(line: ClassifiedLine): readonly string[] {
  if (isForcedCharacter(line)) return FORCED_CHARACTER_CLASSES;
  return LINE_CLASSES[line.kind] ?? [];
}
