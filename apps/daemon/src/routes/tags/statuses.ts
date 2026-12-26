import type { TaggingRefusal, UntaggingRefusal } from "@notemap/core";

import { statusIn } from "../shared/statuses";

/**
 * Both halves absorb a call for what the item already says, so nothing else
 * declines about the tag itself. `trigger-refused` is `422` by the table's own
 * rule — the request was understood and declined — and the conflict it reports
 * is with the template rather than with anything the caller sent.
 */
export const TAG_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "tag-invalid": 422,
  "trigger-refused": 422,
} as const satisfies Record<TaggingRefusal["kind"], number>;

/**
 * Untagging fires nothing, so `trigger-refused` cannot arise on that half and
 * is not offered as if it could. It raises the one thing tagging cannot:
 * `trigger-tag-held`, `409`, where the tag filed the item and what it filed
 * still stands. That is a conflict with the item's state rather than with what
 * was sent, and cancelling the record is the way through it.
 */
export const UNTAG_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "tag-invalid": 422,
  "trigger-tag-held": 409,
} as const satisfies Record<UntaggingRefusal["kind"], number>;

export function tagStatus<R extends TaggingRefusal>(
  refusal: R,
): (typeof TAG_STATUS)[R["kind"]] {
  return statusIn(TAG_STATUS, refusal);
}

export function untagStatus<R extends UntaggingRefusal>(
  refusal: R,
): (typeof UNTAG_STATUS)[R["kind"]] {
  return statusIn(UNTAG_STATUS, refusal);
}
