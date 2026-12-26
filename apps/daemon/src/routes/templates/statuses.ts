import type {
  RoutingTemplateRefusal,
  TemplateResolveRefusal,
} from "@notemap/core";

import { statusIn } from "../shared/statuses";

/**
 * Saving a template. `404` is the id itself; `409` is a trigger tag another
 * template already claims, which is a conflict with what the pool holds; the
 * rest are `422`, the request having been understood and declined.
 */
export const TEMPLATE_STATUS = {
  "unknown-template": 404,
  "unknown-destination": 422,
  "trigger-tag-invalid": 422,
  "trigger-tag-unreserved": 422,
  "trigger-tag-taken": 409,
  "unknown-pattern-field": 422,
  "unknown-pattern-format": 422,
  "asked-invalid": 422,
} as const satisfies Record<RoutingTemplateRefusal["kind"], number>;

/** Resolving one, which a preview from a template does first. */
export const TEMPLATE_RESOLVE_STATUS = {
  "no-such-item": 404,
  "unknown-template": 404,
  "argument-not-asked": 422,
} as const satisfies Record<TemplateResolveRefusal["kind"], number>;

export function templateStatus<R extends RoutingTemplateRefusal>(
  refusal: R,
): (typeof TEMPLATE_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_STATUS, refusal);
}

export function templateResolveStatus<R extends TemplateResolveRefusal>(
  refusal: R,
): (typeof TEMPLATE_RESOLVE_STATUS)[R["kind"]] {
  return statusIn(TEMPLATE_RESOLVE_STATUS, refusal);
}
