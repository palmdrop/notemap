import type {
  AmendMarkRefusal,
  CancelRefusal,
  DeliveryRefusal,
  LocateRefusal,
  OutputRefusal,
  ReinstateRefusal,
  RoutingRefusal,
  TemplateRoutingRefusal,
  WithdrawRefusal,
} from "@notemap/core";

import { statusIn } from "../shared/statuses";

export const ROUTING_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "unknown-destination": 422,
  "destination-retired": 409,
  "already-marked": 409,
} as const satisfies Record<RoutingRefusal["kind"], number>;

/**
 * Routing to a destination. Everything the pool understood and declined is
 * `422`. `unreachable` is a destination that could not say what it accepts; one
 * that cannot be reached to deliver answers `200` with a pending record.
 */
export const DELIVERY_STATUS = {
  "no-such-item": 404,
  "item-purged": 404,
  "unknown-destination": 422,
  "capability-undeclared": 422,
  "payload-type-unsupported": 422,
  "arguments-invalid": 422,
  "content-invalid": 422,
  "unknown-payload-type": 422,
  unreachable: 422,
  "destination-retired": 409,
  "destination-unusable": 409,
} as const satisfies Record<DeliveryRefusal["kind"], number>;

/**
 * Routing from one: delivery's own table, plus the template that is not there
 * and the values given for what it asks.
 */
export const TEMPLATE_ROUTING_STATUS = {
  ...DELIVERY_STATUS,
  "unknown-template": 404,
  "argument-not-asked": 422,
  "argument-missing": 422,
} as const satisfies Record<TemplateRoutingRefusal["kind"], number>;

/** The two `409`s conflict with state the caller can already read — a record that has landed, and one somebody holds a lease on. */
export const CANCEL_STATUS = {
  "no-such-record": 404,
  "not-pending": 409,
  "delivery-in-flight": 409,
} as const satisfies Record<CancelRefusal["kind"], number>;

/** Each `409` names the way through it: a pending record or a mark by hand is cancelled instead. */
export const WITHDRAW_STATUS = {
  "no-such-record": 404,
  "not-delivered": 409,
  "marked-by-hand": 409,
  "already-withdrawn": 409,
} as const satisfies Record<WithdrawRefusal["kind"], number>;

export const AMEND_MARK_STATUS = {
  "no-such-record": 404,
  "not-a-mark": 409,
  "unknown-destination": 422,
  "destination-retired": 409,
} as const satisfies Record<AmendMarkRefusal["kind"], number>;

export const REINSTATE_STATUS = {
  "no-such-record": 404,
  "not-withdrawn": 409,
  "edited-since-withdrawal": 409,
  superseded: 409,
} as const satisfies Record<ReinstateRefusal["kind"], number>;

export const LOCATE_STATUS = {
  "no-such-record": 404,
  "not-delivered": 409,
  "marked-by-hand": 409,
} as const satisfies Record<LocateRefusal["kind"], number>;

/**
 * Reading what a delivery produced. All three are `404`, distinguished by code:
 * a record with no output is ordinary rather than a fault, and nothing else in
 * the domain has a state for it.
 */
export const OUTPUT_STATUS = {
  "no-such-record": 404,
  "no-output": 404,
  "blob-missing": 404,
} as const satisfies Record<OutputRefusal["kind"], number>;

export function outputStatus<R extends OutputRefusal>(
  refusal: R,
): (typeof OUTPUT_STATUS)[R["kind"]] {
  return statusIn(OUTPUT_STATUS, refusal);
}

export function routingStatus<R extends RoutingRefusal>(
  refusal: R,
): (typeof ROUTING_STATUS)[R["kind"]] {
  return statusIn(ROUTING_STATUS, refusal);
}

export function deliveryStatus<R extends DeliveryRefusal>(
  refusal: R,
): (typeof DELIVERY_STATUS)[R["kind"]] {
  return statusIn(DELIVERY_STATUS, refusal);
}

export function cancelStatus<R extends CancelRefusal>(
  refusal: R,
): (typeof CANCEL_STATUS)[R["kind"]] {
  return statusIn(CANCEL_STATUS, refusal);
}

export function withdrawStatus<R extends WithdrawRefusal>(
  refusal: R,
): (typeof WITHDRAW_STATUS)[R["kind"]] {
  return statusIn(WITHDRAW_STATUS, refusal);
}

export function amendMarkStatus<R extends AmendMarkRefusal>(
  refusal: R,
): (typeof AMEND_MARK_STATUS)[R["kind"]] {
  return statusIn(AMEND_MARK_STATUS, refusal);
}

export function reinstateStatus<R extends ReinstateRefusal>(
  refusal: R,
): (typeof REINSTATE_STATUS)[R["kind"]] {
  return statusIn(REINSTATE_STATUS, refusal);
}

export function locateStatus<R extends LocateRefusal>(
  refusal: R,
): (typeof LOCATE_STATUS)[R["kind"]] {
  return statusIn(LOCATE_STATUS, refusal);
}

export function templateRoutingStatus<R extends TemplateRoutingRefusal>(
  refusal: R,
): (typeof TEMPLATE_ROUTING_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_ROUTING_STATUS, refusal);
}
