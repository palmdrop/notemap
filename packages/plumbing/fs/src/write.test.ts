import { mkdtempSync, rmSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { TEMPORARY_PREFIX } from "./temporary";
import { createFile, replaceFile } from "./write";

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "notemap-fs-"));
});

afterEach(() => {
  rmSync(directory, { recursive: true, force: true });
});

const encoded = (text: string) => new TextEncoder().encode(text);

/** Yields `first`, lets `meanwhile` look at the disk, then fails, as a crash part-way would. */
async function* failingAfter(
  first: string,
  meanwhile: () => Promise<void>,
): AsyncGenerator<Uint8Array> {
  yield encoded(first);
  await meanwhile();
  throw new Error("the write was cut off");
}

async function* chunks(...parts: string[]): AsyncGenerator<Uint8Array> {
  for (const part of parts) yield encoded(part);
}

describe("replaceFile", () => {
  it("replaces what is there", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "old");

    await replaceFile(path, "new");

    expect(await readFile(path, "utf8")).toBe("new");
  });

  it("makes the folders the file goes in", async () => {
    const path = join(directory, "a", "b", "note.md");

    await replaceFile(path, chunks("one ", "two"));

    expect(await readFile(path, "utf8")).toBe("one two");
  });

  it("leaves the old file whole while the new one is written, and after it fails", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "the old file");
    const seen: string[] = [];

    await expect(
      replaceFile(
        path,
        failingAfter("half of the n", async () => {
          seen.push(await readFile(path, "utf8"));
        }),
      ),
    ).rejects.toThrow("cut off");

    expect(seen).toEqual(["the old file"]);
    expect(await readFile(path, "utf8")).toBe("the old file");
    expect(await readdir(directory)).toEqual(["note.md"]);
  });

  it("writes beside the target, under the prefix, unless told a name", async () => {
    const path = join(directory, "note.md");
    const named: string[] = [];

    await replaceFile(
      path,
      failingAfter("x", async () => {
        named.push(...(await readdir(directory)));
      }),
    ).catch(() => undefined);
    await replaceFile(
      path,
      failingAfter("x", async () => {
        named.push(...(await readdir(directory)));
      }),
      { temporary: (target) => `${target}.mine.tmp` },
    ).catch(() => undefined);

    expect(named).toHaveLength(2);
    expect(named[0]).toMatch(/^\.notemap-note\.md\.[0-9a-f]{12}$/);
    expect(named[0]?.startsWith(TEMPORARY_PREFIX)).toBe(true);
    expect(named[1]).toBe("note.md.mine.tmp");
  });

  it("writes bytes as they are", async () => {
    const path = join(directory, "blob");
    const bytes = new Uint8Array([0, 255, 10, 13]);

    await replaceFile(path, bytes);

    expect(new Uint8Array(await readFile(path))).toEqual(bytes);
  });
});

describe("createFile", () => {
  it("creates a file where there is none", async () => {
    const path = join(directory, "deeper", "note.md");

    await createFile(path, "words");

    expect(await readFile(path, "utf8")).toBe("words");
  });

  it("refuses beside an existing file, and leaves it as it was", async () => {
    const path = join(directory, "note.md");
    await writeFile(path, "somebody's own");

    await expect(createFile(path, "mine")).rejects.toMatchObject({
      code: "EEXIST",
    });

    expect(await readFile(path, "utf8")).toBe("somebody's own");
    expect(await readdir(directory)).toEqual(["note.md"]);
  });

  it("refuses where a folder stands", async () => {
    const path = join(directory, "note.md");
    await mkdir(path);

    await expect(createFile(path, "mine")).rejects.toMatchObject({
      code: "EEXIST",
    });
  });

  it("leaves nothing behind when the write fails", async () => {
    const path = join(directory, "note.md");

    await expect(
      createFile(
        path,
        failingAfter("half", async () => undefined),
      ),
    ).rejects.toThrow("cut off");

    expect(await readdir(directory)).toEqual([]);
  });
});
