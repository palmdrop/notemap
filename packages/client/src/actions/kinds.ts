import type { Action, ActionKind } from "#api/types";

export const FAILURE_KINDS = [
  "delivery-failed",
  "work-failed",
  "work-abandoned",
] as const satisfies readonly ActionKind[];

export function isFailure(kind: ActionKind): boolean {
  return (FAILURE_KINDS as readonly ActionKind[]).includes(kind);
}

/** What a route ends on: it landed, was called off, failed, or was given up on. */
export const ROUTE_ENDINGS = [
  "routed",
  "delivery-cancelled",
  "delivery-failed",
  "work-abandoned",
] as const satisfies readonly ActionKind[];

export function isRouteEnding(kind: ActionKind): boolean {
  return (ROUTE_ENDINGS as readonly ActionKind[]).includes(kind);
}

/** A failure with the retried code is not over, though its kind is an ending. */
export function endsRoute(action: Pick<Action, "kind" | "detail">): boolean {
  return (
    isRouteEnding(action.kind) &&
    !(action.kind === "delivery-failed" && hasRetriedCode(action.detail))
  );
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

/** A failure's code, and the destination's own words for it where it gave any. */
export function failureOf(detail: Action["detail"]): {
  readonly code?: string;
  readonly said?: string;
} {
  const failure = detail["failure"];
  if (typeof failure !== "object" || failure === null) return {};

  const held = failure as Record<string, unknown>;
  const code = held["code"];
  const said = held["detail"];
  return {
    ...(typeof code === "string" ? { code } : {}),
    ...(typeof said === "string" ? { said } : {}),
  };
}

/** The code a shell reads as the pool trying again, until a delivery's attempts run out. */
const RETRIED_CODE = "unreachable";

export function hasRetriedCode(detail: Action["detail"]): boolean {
  return failureOf(detail).code === RETRIED_CODE;
}
