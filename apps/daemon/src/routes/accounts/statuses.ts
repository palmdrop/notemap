import type { AccountRefusal } from "../../accounts";

import { statusIn } from "../shared/statuses";

/**
 * An account held by the daemon. `409` is a destination still naming the one
 * being removed; retiring it, or declaring the account in config, is the way
 * through.
 */
export const ACCOUNT_STATUS = {
  "unknown-account-kind": 404,
  "no-such-account": 404,
  "invalid-account": 422,
  "account-secret-missing": 422,
  "account-in-use": 409,
} as const satisfies Record<AccountRefusal["kind"], number>;

export function accountStatus<R extends AccountRefusal>(
  refusal: R,
): (typeof ACCOUNT_STATUS)[R["kind"]] {
  return statusIn(ACCOUNT_STATUS, refusal);
}
