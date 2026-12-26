import { describe, expect, it } from "vitest";

import type { ActionKind } from "#api/types";
import {
  endsRoute,
  failureOf,
  FAILURE_KINDS,
  hasRetriedCode,
  isFailure,
  isRouteEnding,
  isRouting,
  ROUTE_ENDINGS,
  ROUTING_KINDS,
} from "./kinds";

const SOME_OTHERS: readonly ActionKind[] = [
  "captured",
  "template-fired",
  "delivery-held",
  "tagged",
];

describe("the failures", () => {
  it("are a delivery that failed and work that failed or was given up on", () => {
    expect([...FAILURE_KINDS].sort()).toEqual([
      "delivery-failed",
      "work-abandoned",
      "work-failed",
    ]);
    for (const kind of FAILURE_KINDS) expect(isFailure(kind)).toBe(true);
    for (const kind of SOME_OTHERS) expect(isFailure(kind)).toBe(false);
    expect(isFailure("delivery-cancelled")).toBe(false);
  });
});

describe("what ends a route", () => {
  it("is landing, a cancellation, a failure, or giving up", () => {
    expect([...ROUTE_ENDINGS].sort()).toEqual([
      "delivery-cancelled",
      "delivery-failed",
      "routed",
      "work-abandoned",
    ]);
    for (const kind of ROUTE_ENDINGS) expect(isRouteEnding(kind)).toBe(true);
    for (const kind of SOME_OTHERS) expect(isRouteEnding(kind)).toBe(false);
    expect(isRouteEnding("work-failed")).toBe(false);
  });

  it("is a failure the pool does not try again", () => {
    expect(
      endsRoute({
        kind: "delivery-failed",
        detail: { failure: { code: "rejected-by-destination" } },
      }),
    ).toBe(true);
    expect(endsRoute({ kind: "delivery-failed", detail: {} })).toBe(true);
  });

  it("is not a failure the pool will try again", () => {
    expect(
      endsRoute({
        kind: "delivery-failed",
        detail: { failure: { code: "unreachable" } },
      }),
    ).toBe(false);
  });

  /** Its attempts ran out, and the abandon beside it is giving up. */
  it("is giving up whatever the code", () => {
    expect(
      endsRoute({
        kind: "work-abandoned",
        detail: { failure: { code: "unreachable" } },
      }),
    ).toBe(true);
    expect(endsRoute({ kind: "routed", detail: {} })).toBe(true);
    expect(endsRoute({ kind: "template-fired", detail: {} })).toBe(false);
  });
});

describe("the routing kinds", () => {
  it("are every kind about a routing record", () => {
    expect([...ROUTING_KINDS].sort()).toEqual([
      "delivery-cancelled",
      "delivery-failed",
      "delivery-reinstated",
      "delivery-withdrawn",
      "routed",
    ]);
    for (const kind of ROUTING_KINDS) expect(isRouting(kind)).toBe(true);
    for (const kind of SOME_OTHERS) expect(isRouting(kind)).toBe(false);
    expect(isRouting("work-abandoned")).toBe(false);
  });
});

describe("a failure", () => {
  it("reads its code and the destination's words", () => {
    expect(
      failureOf({ failure: { code: "unreachable", detail: "not mounted" } }),
    ).toEqual({ code: "unreachable", said: "not mounted" });
    expect(failureOf({ failure: { code: 3, detail: null } })).toEqual({});
    expect(failureOf({ failure: "unreachable" })).toEqual({});
    expect(failureOf({})).toEqual({});
  });
});

describe("the retried code", () => {
  it("is a destination out of reach", () => {
    expect(hasRetriedCode({ failure: { code: "unreachable" } })).toBe(true);
  });

  it("is no other code", () => {
    expect(
      hasRetriedCode({ failure: { code: "rejected-by-destination" } }),
    ).toBe(false);
    expect(
      hasRetriedCode({ failure: { code: "delivery-outcome-unknown" } }),
    ).toBe(false);
  });

  it("is nothing where the detail carries no failure", () => {
    expect(hasRetriedCode({})).toBe(false);
    expect(hasRetriedCode({ failure: null })).toBe(false);
    expect(hasRetriedCode({ failure: "unreachable" })).toBe(false);
    expect(hasRetriedCode({ code: "unreachable" })).toBe(false);
  });
});
