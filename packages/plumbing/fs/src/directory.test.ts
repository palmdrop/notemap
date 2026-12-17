import { mkdtempSync, rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { removeIfPresent } from "./directory";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "notemap-fs-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("removeIfPresent", () => {
  it("removes a file and says so", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "words");

    expect(await removeIfPresent(path)).toBe(true);
    expect(await removeIfPresent(path)).toBe(false);
  });

  it("refuses what it cannot remove, rather than calling it absent", async () => {
    const path = join(directory, "folder");
    await mkdir(path);

    await expect(removeIfPresent(path)).rejects.toThrow();
  });
});
