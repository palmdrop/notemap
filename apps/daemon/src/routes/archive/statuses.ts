import type { ArchiveRefusal } from "@notemap/core";

/** `item-purged` is part of the refusal a client parses; purge is not built. */
export const ARCHIVE_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "already-archived": 409,
  "not-archived": 409,
} as const satisfies Record<ArchiveRefusal["kind"], number>;
