import { open, realpath, rename, stat } from "node:fs/promises";

import { throughTemporary } from "./write";

/** What a file was when it was read, which is how a later write tells whether anyone wrote it since. */
export type Snapshot = { readonly mtimeMs: number; readonly size: number };

/** The file and what it was as it was read, from one open handle; absent where there is no file. */
export async function readWithSnapshot(
  path: string,
): Promise<{ text: string; snapshot: Snapshot } | undefined> {
  const file = await open(path, "r").catch((cause: unknown) => {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return undefined;
    throw cause;
  });
  if (file === undefined) return undefined;

  try {
    const { mtimeMs, size } = await file.stat();
    return { text: await file.readFile("utf8"), snapshot: { mtimeMs, size } };
  } finally {
    await file.close();
  }
}

/**
 * Replaces `path`, which the caller read as `read`, and answers `false` without
 * touching it where it is no longer what was read. Renaming over a symlink
 * would replace the link rather than write through it, so the target is
 * resolved first and the real file is what gets replaced.
 *
 * An edit landing between the check and the rename, or one that keeps both the
 * size and a coarse filesystem's timestamp, still gets past.
 */
export async function replaceIfUnchanged(
  path: string,
  contents: string,
  read: Snapshot,
): Promise<boolean> {
  const real = await realpath(path).catch(() => path);
  let replaced = false;
  await throughTemporary(real, contents, {}, async (temporary, to) => {
    if (!(await unchanged(to, read))) return;
    await rename(temporary, to);
    replaced = true;
  });
  return replaced;
}

async function unchanged(path: string, read: Snapshot): Promise<boolean> {
  const now = await stat(path).catch(() => undefined);
  return now?.mtimeMs === read.mtimeMs && now.size === read.size;
}
