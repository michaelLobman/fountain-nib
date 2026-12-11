import { describe, expect, it } from "vitest";
import { saveWithFreeName } from "../../src/export/saveWithFreeName";

interface FakeVault {
  readonly files: Set<string>;
  readonly attempts: string[];
  readonly choosePath: () => string;
  readonly exists: (path: string) => boolean;
  readonly create: (path: string) => Promise<string>;
}

function fakeVault(takenByOthers: readonly string[] = []): FakeVault {
  const files = new Set<string>();
  const attempts: string[] = [];
  const pending = [...takenByOthers];
  return {
    files,
    attempts,
    choosePath: () => {
      for (let copy = 1; ; copy++) {
        const path = `Script (${String(copy)}).pdf`;
        if (!files.has(path)) return path;
      }
    },
    exists: (path) => files.has(path),
    create: (path) => {
      attempts.push(path);
      if (pending.includes(path)) {
        pending.splice(pending.indexOf(path), 1);
        files.add(path);
        return Promise.reject(new Error("File already exists."));
      }
      files.add(path);
      return Promise.resolve(path);
    },
  };
}

describe("saveWithFreeName", () => {
  it("saves under the first free name", async () => {
    const vault = fakeVault();
    await expect(saveWithFreeName(vault)).resolves.toBe("Script (1).pdf");
    expect(vault.attempts).toEqual(["Script (1).pdf"]);
  });

  it("takes the next free name when another save took the name first", async () => {
    const vault = fakeVault(["Script (1).pdf"]);
    await expect(saveWithFreeName(vault)).resolves.toBe("Script (2).pdf");
    expect(vault.attempts).toEqual(["Script (1).pdf", "Script (2).pdf"]);
  });

  it("gives up after three names are taken", async () => {
    const vault = fakeVault([
      "Script (1).pdf",
      "Script (2).pdf",
      "Script (3).pdf",
    ]);
    await expect(saveWithFreeName(vault)).rejects.toThrow("already exists");
    expect(vault.attempts).toHaveLength(3);
  });

  it("rethrows a failure that isn't about the name without retrying", async () => {
    const vault = fakeVault();
    const failure = new Error("Disk full.");
    await expect(
      saveWithFreeName({ ...vault, create: () => Promise.reject(failure) }),
    ).rejects.toBe(failure);
  });
});
