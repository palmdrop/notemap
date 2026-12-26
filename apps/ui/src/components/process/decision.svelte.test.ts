import { flushSync } from "svelte";
import { afterEach, expect, test } from "vitest";

import type {
  DestinationDescription,
  ResolvedRoutingTemplate,
  RoutingTemplate,
} from "@notemap/client";
import { anItem, json, routeOf } from "@notemap/client/testing";

import { pool } from "$testing/pool";

import { Decision } from "./decision.svelte";

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";
const BOARD = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a78";

const TEXT = { type: "string" };

const described = (
  ...capabilities: readonly { name: string; argumentsSchema?: unknown }[]
) =>
  ({
    kind: "described",
    capabilities: capabilities.map((one) => ({ accepts: ["text"], ...one })),
  }) as unknown as DestinationDescription;

const CREATE = {
  name: "create",
  argumentsSchema: {
    type: "object",
    properties: { directory: TEXT, filename: TEXT },
  },
};
const APPEND = {
  name: "append",
  argumentsSchema: { type: "object", properties: { heading: TEXT } },
};

const RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
  name: "research",
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research/{{captured_at}}" },
} as unknown as RoutingTemplate;
const OTHER = {
  ...RESEARCH,
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a91",
  name: "other",
} as unknown as RoutingTemplate;

const RESOLVED = {
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research/2026-09-04", count: 3 },
} as unknown as ResolvedRoutingTemplate;

let cleanup: (() => void) | undefined;
afterEach(() => cleanup?.());

function deciding(): Decision {
  pool((request) =>
    routeOf(request) === "GET /v1/destinations"
      ? json(200, { values: [] })
      : json(404, { error: { code: "unknown-route" } }),
  );
  let decision: Decision | undefined;
  cleanup = $effect.root(() => {
    decision = new Decision(() => anItem("one"));
  });
  flushSync();
  return decision!;
}

/** A template taken and landed on its destination, as the route page does it. */
function templated(decision: Decision): void {
  const taking = decision.take(RESEARCH);
  decision.resolve(taking, RESOLVED);
  decision.describe(VAULT, described(CREATE, APPEND));
  decision.pin(taking);
  flushSync();
}

test("taking a template holds it alone, whatever was held before", () => {
  const decision = deciding();
  decision.settle(BOARD);
  decision.give("directory", "kept");
  decision.said = "turned down";

  decision.take(RESEARCH);

  expect(decision.held.applied?.id).toBe(RESEARCH.id);
  expect(decision.held.chosen).toBeUndefined();
  expect(decision.held.args).toEqual({});
  expect(decision.said).toBe("");
});

test("a resolve for the taking held settles its destination", () => {
  const decision = deciding();
  const taking = decision.take(RESEARCH);

  expect(decision.resolve(taking, RESOLVED)).toBe(true);

  expect(decision.held.resolved).toEqual(RESOLVED);
  expect(decision.held.chosen).toBe(VAULT);
  expect(decision.held.described).toBeUndefined();
  expect(decision.held.placing).toBe(true);
});

test("a resolve for a taking let go changes nothing", () => {
  const decision = deciding();
  const first = decision.take(RESEARCH);
  decision.release();
  decision.settle(BOARD);

  expect(decision.resolve(first, RESOLVED)).toBe(false);
  expect(decision.held.chosen).toBe(BOARD);

  decision.take(OTHER);
  expect(decision.resolve(first, RESOLVED)).toBe(false);
  expect(decision.held.applied?.id).toBe(OTHER.id);
  expect(decision.held.resolved).toBeUndefined();
  expect(decision.held.chosen).toBeUndefined();
});

test("a resolve for the same template taken before it was let go changes nothing", () => {
  const decision = deciding();
  const first = decision.take(RESEARCH);
  decision.release();
  decision.take(RESEARCH);

  expect(decision.resolve(first, RESOLVED)).toBe(false);

  expect(decision.held.resolved).toBeUndefined();
  expect(decision.held.chosen).toBeUndefined();
});

test("a resolve for a taking given back by restore changes nothing", () => {
  const decision = deciding();
  const taking = decision.take(RESEARCH);
  const held = decision.hold();

  decision.restore(held);

  expect(decision.resolve(taking, RESOLVED)).toBe(false);
});

test("settling on a destination lets go of what was decided about the last", () => {
  const decision = deciding();
  templated(decision);
  decision.foresee("create");

  decision.settle(BOARD);

  expect(decision.held.chosen).toBe(BOARD);
  expect(decision.held.described).toBeUndefined();
  expect(decision.held.capability).toBeUndefined();
  expect(decision.held.args).toEqual({});
  expect(decision.held.forecast).toBeUndefined();
  expect(decision.held.placing).toBe(true);
  expect(decision.held.applied?.id).toBe(RESEARCH.id);
});

test("a description for the destination held is what it can do", () => {
  const decision = deciding();
  decision.settle(VAULT);

  expect(decision.describe(VAULT, described(CREATE, APPEND))).toBe(true);

  expect(decision.capabilities.map((one) => one.name)).toEqual([
    "create",
    "append",
  ]);
  expect(decision.held.capability).toBeUndefined();
  expect(decision.held.args).toEqual({});
});

test("a description lands with what a template resolved to there, as strings", () => {
  const decision = deciding();
  decision.resolve(decision.take(RESEARCH), RESOLVED);

  decision.describe(VAULT, described(CREATE, APPEND));

  expect(decision.held.capability).toBe("create");
  expect(decision.held.args).toEqual({
    directory: "research/2026-09-04",
    count: "3",
  });
});

test("a description for a destination no longer held changes nothing", () => {
  const decision = deciding();
  decision.settle(VAULT);
  decision.settle(BOARD);

  expect(decision.describe(VAULT, described(CREATE))).toBe(false);

  expect(decision.held.chosen).toBe(BOARD);
  expect(decision.held.described).toBeUndefined();
});

test("pinning folds the form over what the template held resolved to", () => {
  const decision = deciding();
  templated(decision);

  expect(decision.held.placing).toBe(false);
  expect(decision.templated).toBe(true);
});

test("pinning a taking let go, or one with no destination, folds nothing", () => {
  const decision = deciding();
  const first = decision.take(RESEARCH);
  decision.pin(first);
  expect(decision.held.placing).toBe(true);

  decision.release();
  const second = decision.take(RESEARCH);
  decision.resolve(second, RESOLVED);
  decision.pin(first);
  expect(decision.held.placing).toBe(true);
});

test("a refusal of the destination held lets it go and says why", () => {
  const decision = deciding();
  decision.settle(BOARD);

  decision.refuse(BOARD, "unmounted");

  expect(decision.held.chosen).toBeUndefined();
  expect(decision.refusing).toEqual({ [BOARD]: "unmounted" });
});

test("a refusal of the taking held, or of its destination, lets the template go", () => {
  const decision = deciding();
  const first = decision.take(RESEARCH);
  decision.refuse(RESEARCH.id, "no such capability", first);
  expect(decision.held.applied).toBeUndefined();

  decision.resolve(decision.take(RESEARCH), RESOLVED);
  decision.refuse(VAULT, "unmounted");

  expect(decision.held.applied).toBeUndefined();
  expect(decision.held.resolved).toBeUndefined();
  expect(decision.held.chosen).toBeUndefined();
  expect(decision.refusing).toEqual({
    [RESEARCH.id]: "no such capability",
    [VAULT]: "unmounted",
  });
});

test("a refusal of what is no longer held only says why", () => {
  const decision = deciding();
  const first = decision.take(RESEARCH);
  decision.release();
  decision.take(RESEARCH);
  decision.refuse(RESEARCH.id, "gone", first);
  expect(decision.held.applied?.id).toBe(RESEARCH.id);

  decision.refuse(VAULT, "unmounted");
  expect(decision.held.applied?.id).toBe(RESEARCH.id);

  decision.release();
  decision.settle(BOARD);
  decision.refuse(VAULT, "unmounted");
  expect(decision.held.chosen).toBe(BOARD);

  expect(decision.refusing).toEqual({
    [RESEARCH.id]: "gone",
    [VAULT]: "unmounted",
  });
});

test("picking what it does empties the arguments of the last", () => {
  const decision = deciding();
  decision.settle(VAULT);
  decision.describe(VAULT, described(CREATE, APPEND));
  decision.act("create");
  decision.give("directory", "inbox");

  decision.act("append");

  expect(decision.held.capability).toBe("append");
  expect(decision.held.args).toEqual({});
});

test("giving a field keeps the rest", () => {
  const decision = deciding();
  decision.give("directory", "inbox");
  const before = decision.held.args;

  decision.give("filename", "a.md");

  expect(decision.held.args).toEqual({ directory: "inbox", filename: "a.md" });
  expect(before).toEqual({ directory: "inbox" });
});

test("unpinning opens the form and the place", () => {
  const decision = deciding();
  templated(decision);
  decision.opened.place = false;

  decision.unpin();

  expect(decision.held.placing).toBe(true);
  expect(decision.opened.place).toBe(true);
});

test("the line's forecast is held as it says", () => {
  const decision = deciding();

  decision.foresee("append");
  expect(decision.held.forecast).toBe("append");

  decision.foresee(undefined);
  expect(decision.held.forecast).toBeUndefined();
});

test("what is held comes back as it was held, and holding it again is not live", () => {
  const decision = deciding();
  templated(decision);
  decision.unpin();
  decision.give("filename", "a.md");
  decision.foresee("create");

  const held = decision.hold();
  decision.give("filename", "b.md");
  expect(held.args.filename).toBe("a.md");

  decision.release();
  expect(decision.held.applied).toBeUndefined();
  expect(decision.held.chosen).toBeUndefined();

  decision.said = "turned down";
  decision.restore(held);

  expect(decision.hold()).toEqual(held);
  expect(decision.said).toBe("");
});

test("an untouched template commits as itself", () => {
  const decision = deciding();
  templated(decision);

  expect(decision.request()).toEqual({ template: RESEARCH.id });
});

test("a corrected template commits as the destination and the arguments", () => {
  const decision = deciding();
  templated(decision);

  decision.give("directory", "elsewhere");

  expect(decision.request()).toEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "elsewhere" },
  });
});
