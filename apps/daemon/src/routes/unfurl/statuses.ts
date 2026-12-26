import type { UnfurlRefusal } from "../../unfurl";

import { statusIn } from "../shared/statuses";

/**
 * Asking what a link points at. `422` is a request that is wrong on its face —
 * an address that is not `http` or `https`, or one the guard will not fetch;
 * `409` is the pool setting being off, which the caller can read. A target
 * that could not be read is none of these: it answers `200`, unreached.
 */
export const UNFURL_STATUS = {
  "bad-url": 422,
  "address-refused": 422,
  "unfurl-off": 409,
} as const satisfies Record<RouteUnfurlRefusal["kind"], number>;

export type RouteUnfurlRefusal =
  UnfurlRefusal | { readonly kind: "unfurl-off"; readonly setting: string };

export function unfurlStatus<R extends RouteUnfurlRefusal>(
  refusal: R,
): (typeof UNFURL_STATUS)[R["kind"]] {
  return statusIn(UNFURL_STATUS, refusal);
}
