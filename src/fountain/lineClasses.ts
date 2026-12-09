import type { LineKind } from "./classify";

const LINE_CLASSES: Partial<Record<LineKind, readonly string[]>> = {
  titlePage: ["fn-title-page"],
  sceneHeading: ["fn-scene-heading"],
  character: ["fn-character"],
  dialogue: ["fn-dialogue"],
  parenthetical: ["fn-parenthetical"],
  transition: ["fn-transition"],
  fadeIn: ["fn-transition", "fn-fade-in"],
  centered: ["fn-centered"],
  pageBreak: ["fn-page-break"],
};

export function lineClasses(kind: LineKind): readonly string[] {
  return LINE_CLASSES[kind] ?? [];
}
