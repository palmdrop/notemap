import { mkdtempSync, rmSync } from "node:fs";
import {
  readdir,
  readFile,
  symlink,
  utimes,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readWithSnapshot, replaceIfUnchanged } from "./snapshot";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "notemap-fs-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("readWithSnapshot", () => {
  it("is absent where there is no file", async () => {
    expect(await readWithSnapshot(join(directory, "none.md"))).toBeUndefined();
  });

  it("reads the text and its size", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "words");

    const read = await readWithSnapshot(path);

    expect(read?.text).toBe("words");
    expect(read?.snapshot.size).toBe(5);
  });
});

describe("replaceIfUnchanged", () => {
  it("replaces a file that is as it was read", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "old");
    const read = await readWithSnapshot(path);

    expect(await replaceIfUnchanged(path, "new", read!.snapshot)).toBe(true);
    expect(await readFile(path, "utf8")).toBe("new");
  });

  it("leaves a file somebody wrote since it was read", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "old");
    const read = await readWithSnapshot(path);
    await writeFile(path, "their edit");

    expect(await replaceIfUnchanged(path, "new", read!.snapshot)).toBe(false);
    expect(await readFile(path, "utf8")).toBe("their edit");
    expect(await readdir(directory)).toEqual(["note.md"]);
  });

  it("notices a change that kept the size", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "old");
    const read = await readWithSnapshot(path);
    await writeFile(path, "odd");
    const later = new Date(read!.snapshot.mtimeMs + 5_000);
    await utimes(path, later, later);

    expect(await replaceIfUnchanged(path, "new", read!.snapshot)).toBe(false);
    expect(await readFile(path, "utf8")).toBe("odd");
  });

  it("writes through a symlink rather than replacing it", async () => {
    const real = join(directory, "real.md");
    const linked = join(directory, "linked.md");
    await writeFile(real, "old");
    await symlink(real, linked);
    const read = await readWithSnapshot(linked);

    expect(await replaceIfUnchanged(linked, "new", read!.snapshot)).toBe(true);
    expect(await readFile(real, "utf8")).toBe("new");
    expect(await readFile(linked, "utf8")).toBe("new");
  });
});
