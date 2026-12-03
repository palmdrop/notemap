import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/** What the box keeps between launches. Attachments are not kept: their process ends with the box. */
export type Draft = {
  readonly text: string;
  readonly tags: readonly string[];
};

export const EMPTY: Draft = { text: "", tags: [] };

const isEmpty = (draft: Draft) =>
  draft.text.trim() === "" && draft.tags.length === 0;

function parsed(text: string): Draft {
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null) return EMPTY;
  const { text: words, tags } = value as Record<string, unknown>;
  return {
    text: typeof words === "string" ? words : "",
    tags: Array.isArray(tags)
      ? tags.filter((tag) => typeof tag === "string")
      : [],
  };
}

/**
 * A file beside the store. Synchronous, so the draft can still be kept from a
 * process that is being told to exit. None of it throws: a draft that cannot
 * be read or written is a box that starts empty, not one that will not open.
 */
export function drafts(path: string) {
  return {
    read(): Draft {
      try {
        return parsed(readFileSync(path, "utf8"));
      } catch {
        return EMPTY;
      }
    },
    keep(draft: Draft): void {
      try {
        if (isEmpty(draft)) {
          rmSync(path, { force: true });
          return;
        }
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, JSON.stringify(draft));
      } catch {
        // See above.
      }
    },
    drop(): void {
      rmSync(path, { force: true });
    },
  };
}
