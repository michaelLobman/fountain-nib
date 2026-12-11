import type { Plugin } from "obsidian";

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
  const faces: FontFace[] = [];
  let isRemoved = false;
  import("../fonts/atkinsonHyperlegibleMono")
    .then(({ ATKINSON_HYPERLEGIBLE_MONO }) => {
      if (isRemoved) return;
      const FontFaceInWindow = doc.defaultView?.FontFace ?? FontFace;
      for (const { file, descriptors } of ATKINSON_HYPERLEGIBLE_MONO) {
        const face = new FontFaceInWindow(
          FONT_FAMILY,
          file.slice(),
          descriptors,
        );
        faces.push(face);
        doc.fonts.add(face);
        void face.load().catch(reportFontError);
      }
    })
    .catch(reportFontError);
  return () => {
    isRemoved = true;
    for (const face of faces) doc.fonts.delete(face);
  };
}

function reportFontError(error: unknown): void {
  console.error(
    "Fountain Nib: couldn't load Atkinson Hyperlegible Mono",
    error,
  );
}
