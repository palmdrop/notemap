import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, expect, test, vi } from "vitest";

import { asked as sentTo, json, routeOf } from "@notemap/client/testing";

import { firings } from "$lib/routing/firings.svelte";
import { pool } from "$testing/pool";
import Routing from "./Routing.svelte";

afterEach(() => {
  vi.useRealTimers();
});

const PENDING = {
  id: "rec",
  item: "held",
  target: {
    kind: "destination",
    destination: "vault",
    capability: "create",
    arguments: { directory: "projects/research/2026" },
  },
  state: "pending",
  at: "2026-08-19T22:14:00.000Z",
} as const;

/**
 * jsdom lays nothing out, so this pins the shape rather than its effect: the
 * destination is one unit and the place with its mark another, so a narrow
 * rail breaks the line between them and nowhere else.
 */
test("keeps a record to two lines, the mark at the end of the place", async () => {
  pool((request) => {
    if (routeOf(request).endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [
          {
            name: "create",
            accepts: ["text"],
            argumentsSchema: {
              type: "object",
              properties: {
                directory: { type: "string", "x-notemap-path": true },
              },
            },
          },
        ],
      });
    }
    return json(200, { values: [] });
  });

  render(Routing, { summary: undefined, records: [PENDING] });

  const place = await screen.findByText("…/2026");
  const mark = screen.getByRole("img", { name: "pending" });
  const line = screen.getByRole("link");

  expect(line.className).toContain("flex-col");
  expect(line.children).toHaveLength(2);
  const [destination, rest] = [...line.children];
  expect(destination?.textContent).toContain("a destination");
  expect(destination?.contains(mark)).toBe(false);
  expect(rest?.contains(place)).toBe(true);
  expect(rest?.contains(mark)).toBe(true);
  expect(line.title).toBe("a destination projects/research/2026");
});

test("reads a pending create as a path, and as its folder until it has a filename", async () => {
  pool((request) => {
    if (routeOf(request).endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [
          {
            name: "create",
            accepts: ["text"],
            argumentsSchema: {
              type: "object",
              properties: {
                directory: { type: "string", "x-notemap-path": "folders" },
                filename: { type: "string", "x-notemap-path": "leaf" },
              },
            },
          },
        ],
      });
    }
    return json(200, { values: [] });
  });

  const named = {
    ...PENDING,
    id: "named",
    target: {
      ...PENDING.target,
      arguments: {
        directory: "projects/research/2026",
        filename: "a-rather-long-filename-for-the-day.md",
      },
    },
  };
  render(Routing, { summary: undefined, records: [named, PENDING] });

  expect(
    await screen.findByText("…/a-rather-long-filename-for-the-day.md"),
  ).toBeDefined();
  expect(screen.getByText("…/2026/")).toBeDefined();
});

/** Not landed, so the person may still call it off; once landed it is withdrawn instead. */
test("offers cancel on a record not yet delivered, and nothing on one that was", async () => {
  const transport = pool((request) =>
    routeOf(request) === "POST /v1/routing/rec/cancel"
      ? new Response(null, { status: 204 })
      : json(200, { values: [] }),
  );
  let undone = 0;

  const { unmount } = render(Routing, {
    summary: undefined,
    records: [{ ...PENDING, state: "delivered" }],
  });
  await screen.findByRole("link");
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  unmount();

  render(Routing, {
    summary: undefined,
    records: [PENDING],
    onundone: () => (undone += 1),
  });
  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

  await vi.waitFor(() => expect(undone).toBe(1));
  expect(sentTo(transport).map(routeOf)).toContain(
    "POST /v1/routing/rec/cancel",
  );
});

/** What the row offers is what the route in flight offers, read from the same firing. */
test("offers cancel in the window, nothing from its edge while it is attempted, and cancel once retrying", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-08-19T22:14:00.000Z"));
  pool(() => json(200, { values: [] }));
  const until = Date.parse("2026-08-19T22:14:05.000Z");
  firings.opened({ record: "rec", item: "held", name: "Vault", until });

  render(Routing, { summary: undefined, records: [PENDING] });
  await vi.advanceTimersByTimeAsync(0);
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDefined();

  // The second the window closes: never `cancel` on the way to nothing.
  await vi.advanceTimersByTimeAsync(4_000);
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDefined();
  await vi.advanceTimersByTimeAsync(1_000);
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

  firings.retrying("rec");
  await vi.advanceTimersByTimeAsync(0);
  expect(screen.getByRole("button", { name: "Cancel" })).toBeDefined();

  // Landed, it is read again; until then the row offers nothing.
  firings.closed("rec");
  await vi.advanceTimersByTimeAsync(0);
  expect(screen.queryByRole("button", { name: /undo|cancel/ })).toBeNull();
});

test("a summary drawn while the records are read holds each destination's place with a skeleton", () => {
  pool(() => json(200, { values: [] }));
  const summary = {
    records: 2,
    pending: 0,
    to: [
      { kind: "destination" as const, destination: "vault-1" },
      { kind: "user" as const },
    ],
    templates: [],
  };

  const { container, unmount } = render(Routing, { summary, awaiting: true });
  expect(container.querySelectorAll("[data-skeleton='place']")).toHaveLength(1);
  expect(container.textContent).toContain("Manual");
  unmount();

  const settled = render(Routing, { summary });
  expect(settled.container.querySelector("[data-skeleton='place']")).toBeNull();
});

test("a withdrawn record's line on a row says withdrawn, as the item page's does", async () => {
  pool(() => json(200, { values: [] }));
  const withdrawn = {
    ...PENDING,
    state: "delivered",
    withdrawnAt: "2026-08-19T22:20:00.000Z",
  } as const;

  const { unmount } = render(Routing, {
    summary: undefined,
    records: [withdrawn],
  });
  expect((await screen.findByRole("link")).textContent).toContain("withdrawn");
  unmount();

  render(Routing, {
    summary: undefined,
    records: [{ ...PENDING, state: "delivered" }],
  });
  expect((await screen.findByRole("link")).textContent).not.toContain(
    "withdrawn",
  );
});
