import type { Plugin } from "obsidian";
import { ATKINSON_HYPERLEGIBLE_MONO } from "../fonts/atkinsonHyperlegibleMono";

const FONT_FAMILY = "Fountain Nib Atkinson Hyperlegible Mono";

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
  const faces = ATKINSON_HYPERLEGIBLE_MONO.map(
    ({ file, descriptors }) =>
      new FontFaceInWindow(FONT_FAMILY, file.slice(), descriptors),
  );
  for (const face of faces) {
    doc.fonts.add(face);
    face.load().catch((error: unknown) => {
      console.error(
        "Fountain Nib: couldn't load Atkinson Hyperlegible Mono",
        error,
      );
    });
  }
  return () => {
    for (const face of faces) doc.fonts.delete(face);
  };
}
