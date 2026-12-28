import { mergeTitleFields, readTitlePage } from "../fountain/titlePage";
import type { Frontmatter } from "../fountain/noteProperties";
import { layoutScript } from "./layout";
import type { Page } from "./page";
import type { Paper } from "./paper";
import type { DocumentInfo } from "./pdf";
import { fieldLines, layoutTitlePage, scriptTitle } from "./titlePage";

export interface ScriptDocument {
  readonly pages: readonly Page[];
  readonly info: DocumentInfo;
}

export function layoutScriptDocument(
  text: string,
  frontmatter: Frontmatter | undefined,
  fileName: string,
  paper: Paper,
): ScriptDocument {
  const lines = text.normalize("NFC").split(/\r?\n/);
  const fields = mergeTitleFields(frontmatter, readTitlePage(lines));
  return {
    pages: [
      layoutTitlePage(fields, fileName, paper),
      ...layoutScript(lines, paper),
    ],
    info: {
      title: scriptTitle(fields, fileName),
      author: fieldLines(fields.author).join(", ") || null,
    },
  };
}
