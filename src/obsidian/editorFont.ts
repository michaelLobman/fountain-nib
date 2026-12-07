import type { Plugin } from "obsidian";
import { COURIER_PRIME } from "../export/courierPrime";
import type { FontFiles } from "../export/pdf";

const FONT_FAMILY = "Fountain Nib Courier Prime";

const FACE_STYLES: Readonly<Record<keyof FontFiles, FontFaceDescriptors>> = {
  regular: { weight: "400", style: "normal" },
  bold: { weight: "700", style: "normal" },
  italic: { weight: "400", style: "italic" },
  boldItalic: { weight: "700", style: "italic" },
};

export function registerEditorFont(plugin: Plugin): void {
  const faces = Object.entries(FACE_STYLES).map(
    ([key, descriptors]) =>
      new FontFace(
        FONT_FAMILY,
        COURIER_PRIME[key as keyof FontFiles].slice(),
        descriptors,
      ),
  );
  for (const face of faces) {
    document.fonts.add(face);
    face.load().catch((error: unknown) => {
      console.error("Fountain Nib: couldn't load Courier Prime", error);
    });
  }
  plugin.register(() => {
    for (const face of faces) document.fonts.delete(face);
  });
}
