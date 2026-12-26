import type {
  DestinationDeletionRefusal,
  DestinationRefusal,
  RetireRefusal,
} from "@notemap/core";

import { statusIn } from "../shared/statuses";

/** `404` is the id itself; `422` is what it was asked to hold. */
export const DESTINATION_STATUS = {
  "unknown-destination": 404,
  "unknown-destination-kind": 422,
  "invalid-destination-settings": 422,
} as const satisfies Record<DestinationRefusal["kind"], number>;

/** Retirement carries the instant it happened, which a second one would overwrite. */
export const RETIRE_STATUS = {
  "unknown-destination": 404,
  "already-retired": 409,
  "not-retired": 409,
} as const satisfies Record<RetireRefusal["kind"], number>;

/** `409` names retirement as what to do instead of deleting. */
export const DESTINATION_DELETION_STATUS = {
  "unknown-destination": 404,
  "destination-in-use": 409,
} as const satisfies Record<DestinationDeletionRefusal["kind"], number>;

export function destinationStatus<R extends DestinationRefusal>(
  refusal: R,
): (typeof DESTINATION_STATUS)[R["kind"]] {
  return statusIn(DESTINATION_STATUS, refusal);
}

export function retireStatus<R extends RetireRefusal>(
  refusal: R,
): (typeof RETIRE_STATUS)[R["kind"]] {
  return statusIn(RETIRE_STATUS, refusal);
}

export function destinationDeletionStatus<R extends DestinationDeletionRefusal>(
  refusal: R,
): (typeof DESTINATION_DELETION_STATUS)[R["kind"]] {
  return statusIn(DESTINATION_DELETION_STATUS, refusal);
}
