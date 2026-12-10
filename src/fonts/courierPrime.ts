import bold from "../../assets/fonts/CourierPrime-Bold.ttf";
import boldItalic from "../../assets/fonts/CourierPrime-BoldItalic.ttf";
import italic from "../../assets/fonts/CourierPrime-Italic.ttf";
import regular from "../../assets/fonts/CourierPrime-Regular.ttf";

export interface FontFiles {
  readonly regular: Uint8Array<ArrayBuffer>;
  readonly bold: Uint8Array<ArrayBuffer>;
  readonly italic: Uint8Array<ArrayBuffer>;
  readonly boldItalic: Uint8Array<ArrayBuffer>;
}

export const COURIER_PRIME: FontFiles = { regular, bold, italic, boldItalic };
