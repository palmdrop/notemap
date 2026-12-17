import { lstat, open, stat } from "node:fs/promises";
import { dirname, join } from "node:path";

import {
  folderOf,
  Refused,
  Unreachable,
  type Found,
  type Medium,
} from "@notemap/destination-folder";
import {
  createFile,
  readWithSnapshot,
  replaceIfUnchanged,
  type Snapshot,
} from "@notemap/fs";

import { contain, type Contained } from "./paths";

/** What a later attempt may find different: a permission fixed, a disk with room again. */
export const UNREACHABLE: readonly string[] = [
  "EACCES",
  "EPERM",
  "EROFS",
  "ENOSPC",
  "EIO",
];

/** A folder on disk under `realRoot`, which has been reached and read back through its links. */
export function filesystemMedium(
  realRoot: string,
): Medium<Contained, Snapshot> {
  return {
    locate: (target) =>
      guarded(async () => {
        const contained = await contain(realRoot, target);
        if (contained.kind === "refused") throw new Refused(contained.detail);
        return contained.path;
      }),
    child: (folder, name) => ({
      absolute: join(folder.absolute, name),
      relative: folder.relative === "" ? name : `${folder.relative}/${name}`,
    }),
    parent: (path) => ({
      absolute: dirname(path.absolute),
      relative: folderOf(path.relative),
    }),

    look: (path) => guarded(() => look(realRoot, path)),
    read: (path) =>
      guarded(async () => {
        const read = await readWithSnapshot(path.absolute);
        return read && { text: read.text, version: read.snapshot };
      }),
    open: (path, signal) =>
      guarded(async () => {
        const file = await absent(open(path.absolute, "r"));
        return file?.createReadStream(signal === undefined ? {} : { signal });
      }),

    create: (path, contents) =>
      guarded(async () => {
        try {
          await createFile(path.absolute, contents);
          return "written";
        } catch (cause) {
          // `mkdir` meeting a file where a folder goes is not the note being taken.
          const { code, syscall } = cause as NodeJS.ErrnoException;
          if (code === "EEXIST" && syscall === "link") return "taken";
          throw cause;
        }
      }),
    // An open editor's buffer still overwrites this on its next save.
    replace: (path, contents, version) =>
      guarded(async () =>
        (await replaceIfUnchanged(path.absolute, contents, version))
          ? "written"
          : "changed",
      ),
  };
}

/**
 * A link is followed only where it stays inside the root. One leading out is
 * `other`, so nothing is read through it and nothing is written over it.
 */
async function look(
  realRoot: string,
  path: Contained,
): Promise<Found | undefined> {
  const found = await absent(lstat(path.absolute));
  if (found === undefined) return undefined;

  if (found.isSymbolicLink()) {
    const contained = await contain(realRoot, path.relative);
    if (contained.kind === "refused") return { kind: "other" };

    const target = await absent(stat(path.absolute));
    if (target === undefined) return { kind: "other" };
    return kindOf(target);
  }

  return kindOf(found);
}

function kindOf(found: {
  isDirectory(): boolean;
  isFile(): boolean;
  size: number;
}): Found {
  if (found.isDirectory()) return { kind: "folder" };
  if (found.isFile()) return { kind: "file", bytes: found.size };
  return { kind: "other" };
}

/** Nothing there, rather than a failure: `ENOENT`, or a file where a folder was meant. */
async function absent<T>(pending: Promise<T>): Promise<T | undefined> {
  try {
    return await pending;
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw cause;
  }
}

async function guarded<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (cause) {
    const code = (cause as NodeJS.ErrnoException).code;
    if (code !== undefined && UNREACHABLE.includes(code)) {
      throw new Unreachable(cause instanceof Error ? cause.message : code, {
        cause,
      });
    }
    throw cause;
  }
}
