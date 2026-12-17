import { link, mkdir, open, rename, unlink } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";
import { dirname } from "node:path";

import { syncDirectory } from "./directory";
import { temporaryBeside } from "./temporary";

export type Contents = string | Uint8Array | AsyncIterable<Uint8Array>;

export type Writing = {
  /** Where the bytes go before they are put in place, beside the target. */
  readonly temporary?: (path: string) => string;
};

/**
 * Puts `contents` at `path` by rename, replacing whatever is there, so a crash
 * or a reader sees the previous file or the new one and never a truncated one.
 */
export function replaceFile(
  path: string,
  contents: Contents,
  writing: Writing = {},
): Promise<void> {
  return throughTemporary(path, contents, writing, rename);
}

/**
 * Puts `contents` at `path` by link, which never replaces: where anything
 * stands at `path` already, this refuses with `EEXIST` and leaves it alone.
 */
export function createFile(
  path: string,
  contents: Contents,
  writing: Writing = {},
): Promise<void> {
  return throughTemporary(path, contents, writing, link);
}

/** A new file at `path`, written and synced; refuses with `EEXIST` where one is there. */
export async function writeSynced(
  path: string,
  contents: Contents,
): Promise<void> {
  const file = await open(path, "wx");
  try {
    if (typeof contents === "string") await file.writeFile(contents, "utf8");
    else if (contents instanceof Uint8Array) await file.writeFile(contents);
    else await drain(file, contents);
    await file.sync();
  } finally {
    await file.close();
  }
}

export async function throughTemporary(
  path: string,
  contents: Contents,
  writing: Writing,
  place: (temporary: string, path: string) => Promise<void>,
): Promise<void> {
  const directory = dirname(path);
  await mkdir(directory, { recursive: true });

  const temporary = (writing.temporary ?? temporaryBeside)(path);
  try {
    await writeSynced(temporary, contents);
    await place(temporary, path);
  } finally {
    await unlink(temporary).catch(() => undefined);
  }

  await syncDirectory(directory);
}

/** Chunk by chunk: what is written may be an hour of audio. */
async function drain(
  file: FileHandle,
  contents: AsyncIterable<Uint8Array>,
): Promise<void> {
  for await (const chunk of contents) await file.write(chunk);
}
