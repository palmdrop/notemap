import { describe, expect, it } from "vitest";

import type { ActionKind } from "#api/types";
import {
  endsRoute,
  failureOf,
  FAILURE_KINDS,
  hasRetriedCode,
  isFailure,
  isRejection,
  isRetrying,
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
    expect(
      endsRoute({
        kind: "delivery-failed",
        detail: { failure: { code: "delivery-unprepared" }, retrying: true },
      }),
    ).toBe(false);
  });

  it("is the last failure once the pool's attempts run out", () => {
    expect(
      endsRoute({
        kind: "delivery-failed",
        detail: { failure: { code: "unreachable" }, retrying: false },
      }),
    ).toBe(true);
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
      "mark-amended",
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

describe("the retried codes", () => {
  it("are a destination out of reach, and a delivery that could not be prepared", () => {
    expect(hasRetriedCode({ failure: { code: "unreachable" } })).toBe(true);
    expect(hasRetriedCode({ failure: { code: "delivery-unprepared" } })).toBe(
      true,
    );
  });

  it("are no other code", () => {
    expect(
      hasRetriedCode({ failure: { code: "rejected-by-destination" } }),
    ).toBe(false);
    expect(
      hasRetriedCode({ failure: { code: "delivery-outcome-unknown" } }),
    ).toBe(false);
  });

  it("are nothing where the detail carries no failure", () => {
    expect(hasRetriedCode({})).toBe(false);
    expect(hasRetriedCode({ failure: null })).toBe(false);
    expect(hasRetriedCode({ failure: "unreachable" })).toBe(false);
    expect(hasRetriedCode({ code: "unreachable" })).toBe(false);
  });
});

describe("whether the pool will try again", () => {
  it("is what the entry says, whatever its code", () => {
    expect(
      isRetrying({ failure: { code: "unreachable" }, retrying: false }),
    ).toBe(false);
    expect(
      isRetrying({
        failure: { code: "rejected-by-destination" },
        retrying: true,
      }),
    ).toBe(true);
  });

  /** Entries from before the pool said so. */
  it("is read by its code where the entry does not say", () => {
    expect(isRetrying({ failure: { code: "unreachable" } })).toBe(true);
    expect(isRetrying({ failure: { code: "delivery-unprepared" } })).toBe(true);
    expect(isRetrying({ failure: { code: "rejected-by-destination" } })).toBe(
      false,
    );
    expect(
      isRetrying({ failure: { code: "unreachable" }, retrying: "no" }),
    ).toBe(true);
  });
});

describe("a rejection", () => {
  it("is the destination's own refusal and no other failure", () => {
    expect(isRejection({ failure: { code: "rejected-by-destination" } })).toBe(
      true,
    );
    expect(isRejection({ failure: { code: "unreachable" } })).toBe(false);
    expect(isRejection({ failure: { code: "delivery-outcome-unknown" } })).toBe(
      false,
    );
    expect(isRejection({})).toBe(false);
  });
});
