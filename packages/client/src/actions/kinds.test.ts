import { describe, expect, it } from "vitest";

import type { ActionKind } from "#api/types";
import {
  endsRoute,
  FAILURE_KINDS,
  hasRetriedCode,
  isFailure,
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
  it("is landing, a cancellation, or the abandon beside a final failure", () => {
    expect([...ROUTE_ENDINGS].sort()).toEqual([
      "delivery-cancelled",
      "routed",
      "work-abandoned",
    ]);
    for (const kind of ROUTE_ENDINGS) expect(endsRoute(kind)).toBe(true);
    for (const kind of SOME_OTHERS) expect(endsRoute(kind)).toBe(false);
  });

  it("is not a failed delivery, which the abandon closes", () => {
    expect(endsRoute("delivery-failed")).toBe(false);
    expect(endsRoute("work-failed")).toBe(false);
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
