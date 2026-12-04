import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { writeFile } from "node:fs/promises";
import { basename, join } from "node:path";

/** What the box keeps between launches. Its files are paths: a clipboard's picture is held as one. */
export type Draft = {
  readonly text: string;
  readonly tags: readonly string[];
  readonly files: readonly string[];
};

/** A draft as it is opened again, without the files that have gone since it was kept. */
export type Restored = Draft & { readonly gone: readonly string[] };

export const EMPTY: Draft = { text: "", tags: [], files: [] };

const DRAFT = "draft.json";

const isEmpty = (draft: Draft) =>
  draft.text.trim() === "" &&
  draft.tags.length === 0 &&
  draft.files.length === 0;

const strings = (value: unknown) =>
  Array.isArray(value)
    ? value.filter((one): one is string => typeof one === "string")
    : [];

function parsed(text: string): Draft {
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null) return EMPTY;
  const { text: words, tags, files } = value as Record<string, unknown>;
  return {
    text: typeof words === "string" ? words : "",
    tags: strings(tags),
    files: strings(files),
  };
}

/**
 * A directory beside the store, holding the draft and the pictures it was
 * given from the clipboard. Synchronous where it can be, so the draft can
 * still be kept from a process that is being told to exit. Reading and keeping
 * never throw: a draft that cannot be read or written is a box that starts
 * empty, not one that will not open.
 */
export function drafts(directory: string) {
  const path = join(directory, DRAFT);
  // The pictures this box holds: read with its draft, or taken from the clipboard
  // since. Only these are let go of, so another box's are left alone.
  const own = new Set<string>();

  function prune(files: readonly string[]): void {
    const named = new Set(files);
    for (const held of own) {
      if (named.has(held)) continue;
      rmSync(held, { force: true });
      own.delete(held);
    }
  }

  function empty(): void {
    prune([]);
    rmSync(path, { force: true });
    try {
      rmdirSync(directory);
    } catch {
      // Another box's pictures are still in it, or it was never made.
    }
  }

  return {
    read(): Restored {
      let draft = EMPTY;
      try {
        draft = parsed(readFileSync(path, "utf8"));
      } catch {
        // See above.
      }
      for (const file of draft.files) {
        if (file.startsWith(join(directory, "/"))) own.add(file);
      }
      return {
        ...draft,
        files: draft.files.filter((file) => existsSync(file)),
        gone: draft.files.filter((file) => !existsSync(file)),
      };
    },
    keep(draft: Draft): void {
      try {
        if (isEmpty(draft)) {
          empty();
          return;
        }
        mkdirSync(directory, { recursive: true });
        // Whole or not at all: a process killed mid-write leaves the last draft.
        writeFileSync(`${path}.${String(process.pid)}`, JSON.stringify(draft));
        renameSync(`${path}.${String(process.pid)}`, path);
        prune(draft.files);
      } catch {
        // See above.
      }
    },
    /** A picture from the clipboard, written here so the draft can name it. */
    async hold(picture: File): Promise<string> {
      mkdirSync(directory, { recursive: true });
      const at = join(directory, basename(picture.name));
      await writeFile(at, new Uint8Array(await picture.arrayBuffer()));
      own.add(at);
      return at;
    },
    drop(): void {
      try {
        empty();
      } catch {
        // See above.
      }
    },
  };
}
