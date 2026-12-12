import { describe, expect, it } from "vitest";
import { pdfOpener } from "../../src/export/pdfTabs";

interface FakeTab {
  readonly id: number;
  showing: string | null;
}

interface FakeFile {
  readonly path: string;
}

function fakeWorkspace() {
  const tabs: FakeTab[] = [];
  const open = pdfOpener<FakeTab, FakeFile>({
    isShowing: (tab, path) => tab.showing === path,
    newTab: () => {
      const tab = { id: tabs.length + 1, showing: null };
      tabs.push(tab);
      return tab;
    },
    open: (tab, pdf) => {
      tab.showing = pdf.path;
      return Promise.resolve();
    },
  });
  return { tabs, open };
}

const script = { path: "Heist.md" };
const otherScript = { path: "Drawer.md" };

describe("pdfOpener", () => {
  it("opens the first export in a new tab", async () => {
    const { tabs, open } = fakeWorkspace();
    await open(script, { path: "Heist 2026-12-12.pdf" });
    expect(tabs).toEqual([{ id: 1, showing: "Heist 2026-12-12.pdf" }]);
  });

  it("reuses the tab while it still shows the last export", async () => {
    const { tabs, open } = fakeWorkspace();
    await open(script, { path: "Heist 2026-12-12.pdf" });
    await open(script, { path: "Heist 2026-12-12 (2).pdf" });
    expect(tabs).toEqual([{ id: 1, showing: "Heist 2026-12-12 (2).pdf" }]);
  });

  it("opens a new tab once the last one shows something else", async () => {
    const { tabs, open } = fakeWorkspace();
    await open(script, { path: "Heist 2026-12-12.pdf" });
    const [first] = tabs;
    if (first) first.showing = "Notes.pdf";
    await open(script, { path: "Heist 2026-12-12 (2).pdf" });
    expect(tabs).toEqual([
      { id: 1, showing: "Notes.pdf" },
      { id: 2, showing: "Heist 2026-12-12 (2).pdf" },
    ]);
  });

  it("keeps each script's tab separate", async () => {
    const { tabs, open } = fakeWorkspace();
    await open(script, { path: "Heist 2026-12-12.pdf" });
    await open(otherScript, { path: "Drawer 2026-12-12.pdf" });
    await open(script, { path: "Heist 2026-12-12 (2).pdf" });
    expect(tabs).toEqual([
      { id: 1, showing: "Heist 2026-12-12 (2).pdf" },
      { id: 2, showing: "Drawer 2026-12-12.pdf" },
    ]);
  });
});
