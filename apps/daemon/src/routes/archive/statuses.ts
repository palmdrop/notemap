import type { ArchiveRefusal } from "@notemap/core";

import { statusIn } from "../shared/statuses";

/** `item-purged` is part of the refusal a client parses; purge is not built. */
export const ARCHIVE_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "already-archived": 409,
  "not-archived": 409,
} as const satisfies Record<ArchiveRefusal["kind"], number>;

export function archiveStatus<R extends ArchiveRefusal>(
  refusal: R,
): (typeof ARCHIVE_STATUS)[R["kind"]] {
  return statusIn(ARCHIVE_STATUS, refusal);
}
