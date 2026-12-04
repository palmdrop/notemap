import { basename } from "node:path";

import type { Attachable } from "./capturing";

/** One line, short enough for a notice to say what was captured. */
export function excerpt(text: string, at = 60): string {
  const line = text.trim().replace(/\s+/gu, " ");
  return line.length <= at ? line : `${line.slice(0, at - 1).trimEnd()}…`;
}

const named = (file: Attachable) =>
  typeof file === "string" ? basename(file) : file.name;

/**
 * What a notice says was captured: the words where there are some, otherwise
 * the file it carried or how many.
 */
export function described(text: string, files: readonly Attachable[]): string {
  if (text.trim() !== "" || files.length === 0) return excerpt(text);
  const [only] = files;
  return files.length === 1 && only !== undefined
    ? excerpt(named(only))
    : `${String(files.length)} attachments`;
}
