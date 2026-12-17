import { open, unlink } from "node:fs/promises";

/** On most filesystems a rename or a link is not durable until its directory is synced. */
export async function syncDirectory(directory: string): Promise<void> {
  // Not every platform lets a directory be opened, and some refuse fsync on
  // one; the write has still happened either way.
  const handle = await open(directory, "r").catch(() => undefined);
  if (handle === undefined) return;

  try {
    await handle.sync().catch(() => undefined);
  } finally {
    await handle.close();
  }
}

/** Absent already is the outcome asked for, not a failure. */
export async function removeIfPresent(path: string): Promise<boolean> {
  try {
    await unlink(path);
    return true;
  } catch (cause) {
    if ((cause as NodeJS.ErrnoException).code === "ENOENT") return false;
    throw cause;
  }
}
