export interface PdfTabs<Tab, File extends { readonly path: string }> {
  readonly isShowing: (tab: Tab, path: string) => boolean;
  readonly newTab: () => Tab;
  readonly open: (tab: Tab, pdf: File) => Promise<void>;
}

export type PdfOpener<File> = (script: File, pdf: File) => Promise<void>;

interface OpenedPdf<Tab> {
  readonly tab: Tab;
  readonly path: string;
}

export function pdfOpener<Tab, File extends { readonly path: string }>(
  tabs: PdfTabs<Tab, File>,
): PdfOpener<File> {
  const lastOpened = new Map<string, OpenedPdf<Tab>>();
  return async (script, pdf) => {
    const previous = lastOpened.get(script.path);
    const tab =
      previous && tabs.isShowing(previous.tab, previous.path)
        ? previous.tab
        : tabs.newTab();
    lastOpened.set(script.path, { tab, path: pdf.path });
    await tabs.open(tab, pdf);
  };
}
