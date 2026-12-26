import { expect, test, describe, it } from "vitest";
import { FAILURE_KINDS, ROUTING_KINDS } from "@notemap/client";

import {
  drawable,
  factOf,
  kindsOfView,
  kindWord,
  pairsOf,
  saidAsNotice,
  VIEW_NAMES,
} from "./kinds";

test("draws a hyphen as a space", () => {
  expect(kindWord("delivery-failed")).toBe("delivery failed");
  expect(kindWord("template-fired")).toBe("template fired");
  expect(kindWord("captured")).toBe("captured");
});

test("says discard where the pool says archive", () => {
  expect(kindWord("archived")).toBe("discarded");
  expect(kindWord("unarchived")).toBe("undiscarded");
});

/** A route in flight is on the status line, and its landing or cancellation is the row. */
test("draws every kind but the two that open a route in flight", () => {
  const drawn = VIEW_NAMES.flatMap(kindsOfView);
  expect(drawn).toHaveLength(33);
  for (const kind of drawn) expect(drawable(kind)).toBe(true);
  expect(drawable("delivery-held")).toBe(false);
  expect(drawable("template-fired")).toBe(false);
});

test("says the routing kinds and the failures as notices, and no others", () => {
  const said = [...ROUTING_KINDS, ...FAILURE_KINDS];
  for (const kind of said) expect(saidAsNotice(kind)).toBe(true);
  const others = VIEW_NAMES.flatMap(kindsOfView).filter(
    (kind) => !(said as readonly string[]).includes(kind),
  );
  expect(others.length).toBeGreaterThan(0);
  for (const kind of others) expect(saidAsNotice(kind)).toBe(false);
  expect(saidAsNotice("delivery-held")).toBe(false);
  expect(saidAsNotice("template-fired")).toBe(false);
});

/** A shell older than its pool still draws what the pool writes. */
test("draws a kind it does not know under its own name, its detail flattened", () => {
  expect(drawable("something-new")).toBe(true);
  expect(kindWord("something-new")).toBe("something new");
  expect(saidAsNotice("something-new")).toBe(false);
  expect(pairsOf("something-new", { a: "b" })).toEqual([
    { key: "a", value: "b" },
  ]);
});

describe("the fact a row carries", () => {
  const naming = {
    template: (id: string) => (id === "tpl" ? "Research" : "a template"),
    destination: (id: string) => (id === "vault" ? "Vault" : "a destination"),
  };

  it("says one fact per kind, and never an id", () => {
    expect(factOf("tagged", { tag: "design" }, naming)).toEqual({
      said: "design",
      trigger: true,
    });
    expect(factOf("archived", { reason: "noise" }, naming)).toEqual({
      said: "noise",
    });
    expect(
      factOf(
        "template-fired",
        { template: "tpl", name: "Research", record: "r" },
        naming,
      ),
    ).toEqual({ said: "Research" });
    expect(factOf("template-deleted", { template: "tpl" }, naming)).toEqual({
      said: "Research",
    });
    expect(
      factOf("destination-retired", { destination: "vault" }, naming),
    ).toEqual({
      said: "Vault",
    });
    expect(
      factOf(
        "delivery-failed",
        { record: "r", failure: { code: "unreachable", detail: "…" } },
        naming,
      ),
    ).toEqual({ said: "unreachable", alarm: true });
    expect(factOf("assets-released", { assets: ["a", "b"] }, naming)).toEqual({
      said: "2 released",
    });
  });

  it("says nothing for a kind whose row says it all", () => {
    expect(
      factOf("routed", { record: "r", pointer: "x.md" }, naming),
    ).toBeUndefined();
    expect(factOf("captured", {}, naming)).toBeUndefined();
    expect(pairsOf("captured", { at: "x" })).toEqual([]);
  });

  it("has no reading for a kind nobody has written yet", () => {
    expect(pairsOf("suggestion-added", { tag: "x" })).toEqual([
      { key: "tag", value: "x" },
    ]);
    expect(factOf("suggestion-added", { tag: "x" }, naming)).toBeUndefined();
  });
});
