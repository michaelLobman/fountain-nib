import italic from "../../assets/fonts/AtkinsonHyperlegibleMono-Italic-VariableFont_wght.ttf";
import upright from "../../assets/fonts/AtkinsonHyperlegibleMono-VariableFont_wght.ttf";

export interface EditorFontFace {
  readonly file: Uint8Array<ArrayBuffer>;
  readonly descriptors: FontFaceDescriptors;
}

const WEIGHTS = "200 800";

export const ATKINSON_HYPERLEGIBLE_MONO: readonly EditorFontFace[] = [
  { file: upright, descriptors: { weight: WEIGHTS, style: "normal" } },
  { file: italic, descriptors: { weight: WEIGHTS, style: "italic" } },
];
