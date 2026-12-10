import type { Plugin } from "obsidian";
import { COURIER_PRIME_SANS } from "../fonts/courierPrimeSans";
import type { FontFiles } from "../fonts/fontFiles";

const FONT_FAMILY = "Fountain Nib Courier Prime Sans";

const FACE_STYLES: Readonly<Record<keyof FontFiles, FontFaceDescriptors>> = {
  regular: { weight: "400", style: "normal" },
  bold: { weight: "700", style: "normal" },
  italic: { weight: "400", style: "italic" },
  boldItalic: { weight: "700", style: "italic" },
};

export type FontLoader = (doc: Document) => void;

export function registerEditorFont(plugin: Plugin): FontLoader {
  const { workspace } = plugin.app;
  const removers = new Map<Document, () => void>();

  plugin.registerEvent(
    workspace.on("window-close", (win) => {
      removers.delete(win.doc);
    }),
  );
  plugin.register(() => {
    for (const remove of removers.values()) remove();
    removers.clear();
  });
  return (doc) => {
    if (!removers.has(doc)) removers.set(doc, addFontFaces(doc));
  };
}

function addFontFaces(doc: Document): () => void {
  const FontFaceInWindow = doc.defaultView?.FontFace ?? FontFace;
  const faces = Object.entries(FACE_STYLES).map(
    ([key, descriptors]) =>
      new FontFaceInWindow(
        FONT_FAMILY,
        COURIER_PRIME_SANS[key as keyof FontFiles].slice(),
        descriptors,
      ),
  );
  for (const face of faces) {
    doc.fonts.add(face);
    face.load().catch((error: unknown) => {
      console.error("Fountain Nib: couldn't load Courier Prime Sans", error);
    });
  }
  return () => {
    for (const face of faces) doc.fonts.delete(face);
  };
}
