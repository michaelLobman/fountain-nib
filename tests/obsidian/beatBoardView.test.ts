// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TFile } from "obsidian";
import type { WorkspaceLeaf } from "obsidian";
import { BeatBoardView } from "../../src/obsidian/beatBoardView";
import { Events } from "../support/fakeObsidian";
import type { FakeViewApp } from "../support/fakeObsidian";
import { installObsidianDomHelpers } from "../support/obsidianDom";

const PROPERTIES = "---\nbeats: true\n---\n";
const FIRST_TEXT = `${PROPERTIES}# Act\n## First card\nOne\n`;
const SECOND_TEXT = `${PROPERTIES}# Act\n## Second card\nTwo\n`;
const READ_MS = 5000;

const first = noteAt("First.md");
const second = noteAt("Second.md");

let notes: Map<string, string>;
let readMs: number;
let writeFails: boolean;
let view: BeatBoardView;

beforeEach(async () => {
  vi.useFakeTimers();
  installObsidianDomHelpers();
  document.body.innerHTML = "";
  notes = new Map([
    [first.path, FIRST_TEXT],
    [second.path, SECOND_TEXT],
  ]);
  readMs = 0;
  writeFails = false;
  const app: FakeViewApp = {
    vault: {
      read: async ({ path }) => {
        await new Promise((resolve) => setTimeout(resolve, readMs));
        return notes.get(path) ?? "";
      },
      modify: ({ path }, text) => {
        if (writeFails) return Promise.reject(new Error("Disk full"));
        notes.set(path, text);
        return Promise.resolve();
      },
    },
    workspace: Object.assign(new Events(), {
      getActiveViewOfType: () => view,
    }),
    scope: {},
  };
  view = new BeatBoardView({ app } as unknown as WorkspaceLeaf, () => {
    return;
  });
  await show(first);
});

afterEach(() => {
  vi.useRealTimers();
});

function noteAt(path: string): TFile {
  return Object.assign(new TFile(), { path });
}

async function show(file: TFile): Promise<void> {
  load(file);
  await vi.advanceTimersByTimeAsync(readMs);
}

function load(file: TFile | null): void {
  const loader = view as unknown as {
    loadFile: (file: TFile | null) => Promise<void>;
  };
  loader.loadFile(file).catch(() => undefined);
}

async function startSlowSwitch(): Promise<void> {
  readMs = READ_MS;
  load(second);
  await vi.advanceTimersByTimeAsync(1);
}

/** Edits past the lock, as a late callback would. */
function pressAddCard(): void {
  view.contentEl.querySelector<HTMLElement>(".fn-board-add")?.click();
}

function titles(): string[] {
  return [
    ...view.contentEl.querySelectorAll<HTMLTextAreaElement>(".fn-card-title"),
  ].map(({ value }) => value);
}

describe("BeatBoardView", () => {
  it("saves an edit into the note it shows", async () => {
    pressAddCard();
    await vi.advanceTimersByTimeAsync(3000);
    expect(notes.get(first.path)).toContain("First card");
    expect(notes.get(first.path)).not.toBe(FIRST_TEXT);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
  });

  it("saves an unsaved edit when switching to another note", async () => {
    pressAddCard();
    await show(second);
    expect(notes.get(first.path)).toContain("First card");
    expect(notes.get(first.path)).not.toBe(FIRST_TEXT);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
    expect(titles()).toEqual(["Second card"]);
  });

  it("clears and locks the board while the next note loads", async () => {
    await startSlowSwitch();
    expect(titles()).toEqual([]);
    expect(view.contentEl.inert).toBe(true);
    await vi.advanceTimersByTimeAsync(READ_MS);
    expect(titles()).toEqual(["Second card"]);
    expect(view.contentEl.inert).toBe(false);
  });

  it("never saves into a note that is still loading", async () => {
    await startSlowSwitch();
    pressAddCard();
    await vi.advanceTimersByTimeAsync(3000);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
    await vi.advanceTimersByTimeAsync(READ_MS);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
    expect(titles()).toEqual(["Second card"]);
  });

  it("leaves the next note alone when a blank board was open", async () => {
    notes.set(first.path, PROPERTIES);
    await show(second);
    await show(first);
    await startSlowSwitch();
    pressAddCard();
    await vi.advanceTimersByTimeAsync(3000);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
  });

  it("leaves a note alone when it's closed before it loads", async () => {
    await startSlowSwitch();
    pressAddCard();
    load(null);
    await vi.advanceTimersByTimeAsync(READ_MS);
    expect(notes.get(second.path)).toBe(SECOND_TEXT);
  });

  it("stays on the board, unlocked, when it can't be saved", async () => {
    pressAddCard();
    writeFails = true;
    await show(second);
    expect(view.file).toBe(first);
    expect(titles()).toContain("First card");
    expect(view.contentEl.inert).toBe(false);
    writeFails = false;
    await view.save();
    expect(notes.get(first.path)).not.toBe(FIRST_TEXT);
  });

  it("takes the focus asked for while loading once it has loaded", async () => {
    await startSlowSwitch();
    view.focusBoard();
    expect(view.contentEl.contains(document.activeElement)).toBe(false);
    await vi.advanceTimersByTimeAsync(READ_MS);
    expect(view.contentEl.contains(document.activeElement)).toBe(true);
  });
});
