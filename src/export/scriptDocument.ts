import { mergeTitleFields, readTitlePage } from "../fountain/titlePage";
import type { Frontmatter } from "../fountain/scriptNote";
import { layoutScript } from "./layout";
import type { Page } from "./page";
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
): ScriptDocument {
  const lines = text.split(/\r?\n/);
  const fields = mergeTitleFields(frontmatter, readTitlePage(lines));
  return {
    pages: [layoutTitlePage(fields, fileName), ...layoutScript(lines)],
    info: {
      title: scriptTitle(fields, fileName),
      author: fieldLines(fields.author ?? fields.authors).join(", ") || null,
    },
  };
}
