import type { Plugin } from "obsidian";
import { COURIER_PRIME } from "../fonts/courierPrime";
import type { FontFiles } from "../fonts/courierPrime";

const FONT_FAMILY = "Fountain Nib Courier Prime";

const FACE_STYLES: Readonly<Record<keyof FontFiles, FontFaceDescriptors>> = {
  regular: { weight: "400", style: "normal" },
  bold: { weight: "700", style: "normal" },
  italic: { weight: "400", style: "italic" },
  boldItalic: { weight: "700", style: "italic" },
};

export function registerEditorFont(plugin: Plugin): void {
  const { workspace } = plugin.app;
  const removers = new Map<Document, () => void>();

  const addTo = (doc: Document): void => {
    if (!removers.has(doc)) removers.set(doc, addFontFaces(doc));
  };

  addTo(document);
  workspace.onLayoutReady(() => {
    workspace.iterateAllLeaves((leaf) => {
      addTo(leaf.view.containerEl.doc);
    });
  });
  plugin.registerEvent(
    workspace.on("window-open", (win) => {
      addTo(win.doc);
    }),
  );
  plugin.registerEvent(
    workspace.on("window-close", (win) => {
      removers.delete(win.doc);
    }),
  );
  plugin.register(() => {
    for (const remove of removers.values()) remove();
    removers.clear();
  });
}

function addFontFaces(doc: Document): () => void {
  const FontFaceInWindow = doc.defaultView?.FontFace ?? FontFace;
  const faces = Object.entries(FACE_STYLES).map(
    ([key, descriptors]) =>
      new FontFaceInWindow(
        FONT_FAMILY,
        COURIER_PRIME[key as keyof FontFiles].slice(),
        descriptors,
      ),
  );
  for (const face of faces) {
    doc.fonts.add(face);
    face.load().catch((error: unknown) => {
      console.error("Fountain Nib: couldn't load Courier Prime", error);
    });
  }
  return () => {
    for (const face of faces) doc.fonts.delete(face);
  };
}
