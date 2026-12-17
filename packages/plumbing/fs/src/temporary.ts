import { randomBytes } from "node:crypto";
import { basename, dirname, join } from "node:path";

/** What a crashed write leaves behind, and what a reader of the directory skips. */
export const TEMPORARY_PREFIX = ".notemap-";

/** In the target's own directory: a rename or a link is only possible within a filesystem. */
export function temporaryBeside(path: string): string {
  return join(
    dirname(path),
    `${TEMPORARY_PREFIX}${basename(path)}.${randomBytes(6).toString("hex")}`,
  );
}
