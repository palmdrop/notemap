import type { Action, ActionKind } from "#api/types";

export const FAILURE_KINDS = [
  "delivery-failed",
  "work-failed",
  "work-abandoned",
] as const satisfies readonly ActionKind[];

export function isFailure(kind: ActionKind): boolean {
  return (FAILURE_KINDS as readonly ActionKind[]).includes(kind);
}

/**
 * What closes a route: it landed, was called off, or was given up on. A
 * delivery that failed for good is given up on in the same change, so the
 * abandon is what ends it.
 */
export const ROUTE_ENDINGS = [
  "routed",
  "delivery-cancelled",
  "work-abandoned",
] as const satisfies readonly ActionKind[];

export function endsRoute(kind: ActionKind): boolean {
  return (ROUTE_ENDINGS as readonly ActionKind[]).includes(kind);
}

/** The kinds about a routing record, which name it in their detail. */
export const ROUTING_KINDS = [
  "routed",
  "delivery-failed",
  "delivery-cancelled",
  "delivery-withdrawn",
  "delivery-reinstated",
] as const satisfies readonly ActionKind[];

export function isRouting(kind: ActionKind): boolean {
  return (ROUTING_KINDS as readonly ActionKind[]).includes(kind);
}

/** The failure the pool tries again, until a delivery's attempts run out. */
export const RETRIED_CODE = "unreachable";

export function hasRetriedCode(detail: Action["detail"]): boolean {
  const failure = detail["failure"];
  return (
    typeof failure === "object" &&
    failure !== null &&
    (failure as Record<string, unknown>)["code"] === RETRIED_CODE
  );
}
