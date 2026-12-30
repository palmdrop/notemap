import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { choicesOf, picking, taking } from "$testing/command";
import { address } from "$testing/address.svelte";
import { tick } from "svelte";
import { afterEach, expect, test, vi } from "vitest";

import type { Action } from "@notemap/client";
import { anItem, json, refusal, routeOf } from "@notemap/client/testing";

import { asked, client, pool, sentUrls } from "$testing/pool";
import { commandOf } from "$lib/command/stack.svelte";
import { log } from "$lib/log/log.svelte";
import { NOTHING_LOGGED } from "$lib/status/said";
import Log from "./Log.svelte";
import BatchRow from "./BatchRow.svelte";
import LogRow from "./LogRow.svelte";
import { VIEWS } from "./views";

const viewNamed = (name: string) => VIEWS.find((view) => view.name === name)!;

vi.mock("$app/navigation", () => import("$testing/router"));
vi.mock("$app/state", () => import("$testing/address.svelte"));

// Module-scoped, as the rail is: the log a test walked is not the next one's.
afterEach(() => {
  log.forget();
  vi.useRealTimers();
});

type Row = Record<string, unknown>;

const AT = "2026-09-02T11%3A14%3A00.000Z";

function anAction(id: string, overrides: Row = {}): Row {
  return {
    id,
    kind: "captured",
    subject: "0198f0c2-9d3a-7b21-8e4f-112233445e6f",
    by: { kind: "person" },
    at: "2026-09-02T11:14:00.000Z",
    detail: {},
    ...overrides,
  };
}

function held(values: Row[], next?: string) {
  return (request: Request) =>
    routeOf(request) === "GET /v1/actions"
      ? json(200, { values, ...(next === undefined ? {} : { next }) })
      : json(200, { values: [] });
}

/** The watcher hands the log actions, where a stub hands it rows. */
function arriving(...rows: Row[]): Action[] {
  return rows as unknown as Action[];
}

/** The route is what reads; a test standing in for it says what to read. */
function reading(item?: string) {
  log.reading("newest-first", item);
}

test("draws what the pool has done, with the kind as the row's own word", async () => {
  pool(held([anAction("one", { kind: "routed" })]));
  render(Log);
  reading();

  expect(await screen.findByText("routed")).toBeDefined();
  // Nothing says who did it: the log is the pool's, and the source is not a fact about the action.
  expect(screen.queryByText("you")).toBeNull();
});

test("says nothing has happened when nothing has", async () => {
  pool(held([]));
  render(Log);
  reading();

  expect(await screen.findByText(NOTHING_LOGGED)).toBeDefined();
  expect(screen.getByText("quiet")).toBeDefined();
});

/** A kind nobody has written a reading for still reads: its detail, flattened. */
test("flattens the detail of a kind it has no reading for", async () => {
  pool(
    held([
      anAction("one", {
        kind: "suggestion-added",
        detail: {
          suggestion: { tag: "design", by: "a model" },
        },
      }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("suggestion.tag")).toBeDefined();
  expect(screen.getByText("design")).toBeDefined();
});

const SUBJECT = "0198f0c2-9d3a-7b21-8e4f-112233445e6f";

/** What the shell holds of the capture, which is what a subject is drawn from. */
function saying(words: string) {
  return (request: Request) =>
    routeOf(request) === `GET /v1/items/${SUBJECT}`
      ? json(
          200,
          anItem(SUBJECT, {
            payload: {
              type: "text",
              content: { text: words },
              metadata: {},
              assets: [],
            },
          }),
        )
      : held([anAction("one")])(request);
}

/** An id is what the pool says; the capture is what a person came to find. */
test("links a subject to the capture it is about, and says purged where the pool holds none", async () => {
  pool(held([anAction("one")]));
  render(Log);
  reading();

  const link = await screen.findByRole("link", { name: "purged" });
  expect(link).toHaveProperty("pathname", `/items/${SUBJECT}`);
  expect(screen.queryByText(/0198f0c2/)).toBeNull();
});

/**
 * An entry naming an id is one nobody can connect to anything they wrote. The
 * capture's own first words go in its place wherever the shell already holds
 * them — which is the whole of what this change was for.
 */
test("says the capture's own first words where the shell holds them", async () => {
  pool(saying("the picker needs a trail"));
  await client.item(SUBJECT);

  render(Log);
  reading();

  const link = await screen.findByRole("link", {
    name: "the picker needs a trail",
  });
  expect(link).toHaveProperty("pathname", `/items/${SUBJECT}`);
});

/** What the cache does not hold is read, every subject on a page in one request. */
test("reads the words of the captures the shell does not hold", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/items"
      ? json(200, {
          values: [
            anItem(SUBJECT, {
              payload: {
                type: "text",
                content: { text: "the picker needs a trail" },
                metadata: {},
                assets: [],
              },
            }),
          ],
        })
      : held([anAction("one"), anAction("two", { kind: "tagged" })])(request),
  );
  render(Log);
  reading();

  expect(
    await screen.findAllByRole("link", { name: "the picker needs a trail" }),
  ).toHaveLength(2);
  expect(asked().filter((route) => route === "GET /v1/items")).toHaveLength(1);
  expect(asked()).not.toContain(`GET /v1/items/${SUBJECT}`);
});

test("names a capture with no words by what it is", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/items"
      ? json(200, {
          values: [
            anItem(SUBJECT, {
              payload: {
                type: "image",
                content: {},
                metadata: {},
                assets: [],
              },
            }),
          ],
        })
      : held([anAction("one")])(request),
  );
  render(Log);
  reading();

  expect(await screen.findByRole("link", { name: "image" })).toBeDefined();
});

/** The same words where a person has committed to one item, not the id again. */
test("says what the narrowed log is narrowed to in the capture's own words", async () => {
  pool(saying("the picker needs a trail"));
  await client.item(SUBJECT);

  render(Log);
  reading(SUBJECT);

  const head = (await screen.findByText("this item")).parentElement;
  expect(head?.textContent).toContain("the picker needs a trail");
  expect(
    screen.getByRole("link", { name: "the picker needs a trail" }),
  ).toHaveProperty("pathname", `/items/${SUBJECT}`);
});

/** The way into history is the item's own; a row offers nothing about narrowing. */
test("offers no narrowing on a row", async () => {
  pool(held([anAction("one")]));
  render(Log);
  reading();
  await screen.findByText("captured");

  expect(screen.queryByRole("link", { name: "only this" })).toBeNull();
  expect(screen.queryByText("history")).toBeNull();
});

test("says what it is narrowed to, and offers the way back", async () => {
  pool(held([anAction("one")]));
  render(Log);
  reading("0198f0c2-9d3a-7b21-8e4f-112233445e6f");

  expect(
    await screen.findByRole("link", { name: "All of the log" }),
  ).toBeDefined();

  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/actions");
  });
});

test("walks on from the position the last page handed back", async () => {
  // Keyed on the position rather than counted: the watcher reads the head on
  // its own, and a stub that counted would hand it somebody else's page.
  pool((request) => {
    if (routeOf(request) !== "GET /v1/actions")
      return json(200, { values: [] });

    const from = new URL(request.url).searchParams.get("after");
    return json(
      200,
      from === null
        ? { values: [anAction("one")], next: `/v1/actions?after=${AT}%2Cone` }
        : { values: [anAction("two")] },
    );
  });
  render(Log);
  reading();

  await fireEvent.click(
    await screen.findByRole("button", { name: "Load more" }),
  );

  await vi.waitFor(() => {
    expect(log.rows.map((action) => action.id)).toEqual(["one", "two"]);
  });
});

/**
 * A keyed block throws on a duplicate, which would take the whole surface down
 * — the worst thing a log can do to somebody working out what went wrong.
 */
test("keeps one row for an id a second page hands back again", async () => {
  pool(held([anAction("one")], `/v1/actions?after=${AT}%2Cone`));
  render(Log);
  reading();

  await fireEvent.click(
    await screen.findByRole("button", { name: "Load more" }),
  );

  await vi.waitFor(() => {
    expect(log.rows.map((action) => action.id)).toEqual(["one"]);
  });
});

test("turning the log around walks it again rather than stitching two orders", async () => {
  const transport = pool(
    held([anAction("one")], `/v1/actions?after=${AT}%2Cone`),
  );
  render(Log);
  reading();

  await vi.waitFor(() => {
    expect(log.shown).toBe(1);
  });

  log.reading("oldest-first", undefined);

  await vi.waitFor(() => {
    expect(log.order).toBe("oldest-first");
    expect(log.shown).toBe(1);
  });

  // A position belongs to the order that made it, so the turn carries none.
  const turned = new URL(transport.sent.at(-1)!.url).searchParams;
  expect(turned.get("order")).toBe("oldest-first");
  expect(turned.has("after")).toBe(false);
});

test("spends the accent on a failure: the kind, the code, and its own words", async () => {
  render(LogRow, {
    action: {
      id: "one",
      kind: "delivery-failed",
      subject: "0198f0c2-9d3a-7b21-8e4f-112233445e6f",
      by: { kind: "notemap" },
      at: "2026-09-02T11:16:00.000Z",
      detail: {
        record: "rec",
        destination: "vault",
        capability: "create",
        attempt: 1,
        failure: { code: "unreachable", detail: "/vaults/obsidian: ENOENT" },
      },
    },
  });

  expect(screen.getByText("delivery failed").className).toContain(
    "text-danger",
  );
  expect(screen.getByText("unreachable").className).toContain("text-danger");
  expect(screen.getByText("/vaults/obsidian: ENOENT").className).toContain(
    "text-danger",
  );
  // What failed is no reservation to call off.
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
});

test("a failed delivery's line says it failed, with no spinner: the entry is what happened", () => {
  render(LogRow, {
    action: {
      id: "one",
      kind: "delivery-failed",
      subject: "0198f0c2-9d3a-7b21-8e4f-112233445e6f",
      by: { kind: "notemap" },
      at: "2026-09-02T11:16:00.000Z",
      detail: {
        record: "rec",
        destination: "vault",
        capability: "create",
        attempt: 3,
        failure: { code: "unreachable", detail: "ENOENT" },
      },
    },
  });

  expect(document.querySelector("[data-spinner]")).toBeNull();
  expect(screen.getByText("failed")).toBeDefined();
});

test("leaves a destruction as a fact rather than a warning", () => {
  render(LogRow, {
    action: {
      id: "one",
      kind: "purged",
      by: { kind: "notemap" },
      at: "2026-09-02T11:30:00.000Z",
      detail: { items: 3 },
    },
  });

  const word = screen.getByText("purged");
  expect(word.className).not.toContain("text-danger");
});

test("says no refusal before a read, and counts nothing", async () => {
  pool(held([anAction("one"), anAction("two")]));
  render(Log);
  expect(screen.queryByRole("status")).toBeNull();
  reading();

  await screen.findAllByText("captured");
  expect(screen.queryByText(/shown/)).toBeNull();
});

/** The read behind the page is what refuses; the page itself stays served. */
test("puts a refusal in the head, in alarm", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/actions"
      ? refusal(422, "bad-position")
      : json(200, { values: [] }),
  );
  render(Log);
  reading();

  const said = await screen.findByText(
    "the app lost its place in the list; reload",
  );
  expect(said.getAttribute("role")).toBe("status");
  expect(said.className).toContain("text-danger");
});

/**
 * The watcher is already asking on the shell's own tempo. A log that did not
 * listen to it was the one surface where reading meant reloading.
 */
test("puts what has happened since at the head of what is drawn", async () => {
  pool(held([anAction("one", { kind: "captured" })]));
  render(Log);
  reading();
  await screen.findByText("captured");

  log.arrived(arriving(anAction("two", { kind: "routed" })));

  await vi.waitFor(() => {
    expect(screen.getByText("routed")).toBeDefined();
  });
  expect(log.rows.map((action) => action.id)).toEqual(["two", "one"]);
});

test("takes what it is already holding only once", async () => {
  pool(held([anAction("one")]));
  render(Log);
  reading();
  await screen.findByText("captured");

  log.arrived(arriving(anAction("one")));

  expect(log.rows.map((action) => action.id)).toEqual(["one"]);
});

/** Narrowed to one item, an entry about another is not what is being read. */
test("leaves out what is not about the item it is narrowed to", async () => {
  pool(held([anAction("one")]));
  render(Log);
  reading("0198f0c2-9d3a-7b21-8e4f-112233445e6f");
  await screen.findByText("captured");

  log.arrived(arriving(anAction("two", { subject: "another" })));

  expect(log.rows.map((action) => action.id)).toEqual(["one"]);
});

test("narrows to a view's kinds, asking the pool rather than sifting the page", async () => {
  pool(held([anAction("one", { kind: "routed" })]));
  render(Log);
  log.reading("newest-first", undefined, ["routed", "delivery-failed"]);
  await screen.findByText("routed");

  const read = asked().find((route) => route === "GET /v1/actions");
  expect(read).toBeDefined();
  expect(sentUrls().findLast((url) => url.includes("/v1/actions"))).toContain(
    "kind=routed%2Cdelivery-failed",
  );

  log.arrived(arriving(anAction("two", { kind: "tagged" })));
  expect(log.rows.map((action) => action.id)).toEqual(["one"]);
});

test("offers the order and the views in the filter, saying which are being read", async () => {
  pool(held([anAction("one", { kind: "routed" })]));
  render(Log);
  log.reading("newest-first", undefined, [
    "routed",
    "delivery-failed",
    "delivery-cancelled",
    "delivery-withdrawn",
    "delivery-reinstated",
    "mark-amended",
  ]);
  await screen.findByText("routed");

  const filter = commandOf("filter");
  expect(filter !== undefined && "count" in filter ? filter.count : 0).toBe(1);
  if (filter !== undefined && "run" in filter) await filter.run();

  const views = await screen.findByRole("group", { name: "Views" });
  const options = within(views).getAllByRole("button");
  expect(options.map((one) => one.textContent?.trim())).toEqual([
    "routing",
    "captures",
    "classification",
    "pool",
  ]);
  expect(options[0]?.getAttribute("aria-pressed")).toBe("true");
  expect(options[1]?.getAttribute("aria-pressed")).toBe("false");
  expect(screen.getByRole("button", { name: "Everything" })).toBeDefined();
});

/**
 * Read oldest-first the page starts at the oldest entry, and what just
 * happened belongs past the end of a walk nobody has finished — under page one
 * it would sit beside entries from months before it.
 */
test("waits for the walk where the log is read oldest-first", async () => {
  pool(held([anAction("one")]));
  render(Log);
  log.reading("oldest-first", undefined);
  await screen.findByText("captured");

  log.arrived(arriving(anAction("two")));

  expect(log.rows.map((action) => action.id)).toEqual(["one"]);
});

/**
 * The wiring the rest of these reach past: the shell's own watcher is what
 * puts news at the head, and `more` is what says the reading is stale.
 */
test("takes what the watcher reads at its head", async () => {
  vi.useFakeTimers();
  let logged = [anAction("one", { kind: "captured" })];
  pool((request) =>
    routeOf(request) === "GET /v1/actions"
      ? json(200, { values: logged })
      : json(200, { values: [] }),
  );

  render(Log);
  reading();
  await vi.advanceTimersByTimeAsync(100);
  expect(log.rows.map((action) => action.id)).toEqual(["one"]);

  logged = [anAction("two", { kind: "routed" }), ...logged];
  await vi.advanceTimersByTimeAsync(10_000);

  expect(log.rows.map((action) => action.id)).toEqual(["two", "one"]);
  vi.useRealTimers();
});

/**
 * More happened than one read answers, so what arrived is not what is missing.
 * The page is read again rather than grown from a head that is not the head.
 */
test("reads again from the top where more happened than a page holds", async () => {
  vi.useFakeTimers();
  let logged = [anAction("one")];
  // A page that always says there is another, so the only thing that changes
  // between the two reads is whether the mark is still on it.
  pool((request) =>
    routeOf(request) === "GET /v1/actions"
      ? json(200, { values: logged, next: `/v1/actions?after=${AT}%2Cx` })
      : json(200, { values: [] }),
  );

  render(Log);
  reading();
  await vi.advanceTimersByTimeAsync(100);

  // The mark's own entry gone from the page: the watcher reads that as more
  // happening than it can hand over.
  logged = [anAction("three"), anAction("two")];
  await vi.advanceTimersByTimeAsync(10_000);

  await vi.waitFor(() => {
    expect(log.rows.map((action) => action.id)).toEqual(["three", "two"]);
  });
  vi.useRealTimers();
});

/**
 * Oldest-first the walk starts at the oldest entry and grows towards the news,
 * so nothing it holds went stale — and ten walked pages are not somebody's to
 * throw away for a burst at the far end.
 */
test("keeps an oldest-first walk where more happened than a page holds", async () => {
  pool(held([anAction("one")]));
  render(Log);
  log.reading("oldest-first", undefined);
  await screen.findByText("captured");

  log.raced();

  expect(log.rows.map((action) => action.id)).toEqual(["one"]);
});

/** The kind is the rail's second line, under the stamp, and is read as words. */
test("draws the kind at the head of the row, beside its fact, and the time alone in the rail", async () => {
  pool(held([anAction("one", { kind: "template-edited" })]));
  const { container } = render(Log);
  reading();

  const word = await screen.findByText("template edited");
  const rail = container.querySelector(".col-start-1");
  expect(rail?.contains(word)).toBe(false);
  expect(word.closest("[data-body]")).not.toBeNull();
  expect(screen.queryByText("template-edited")).toBeNull();
});
test("says discarded where the pool says archived", async () => {
  pool(
    held([
      anAction("one", { kind: "archived", detail: { reason: "noise" } }),
      anAction("two", { kind: "unarchived" }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("discarded")).toBeDefined();
  expect(screen.getByText("undiscarded")).toBeDefined();
  expect(screen.getByText("noise")).toBeDefined();
  expect(screen.queryByText("archived")).toBeNull();
});

/** One fact per row, in a person's words: a template by name, never by id. */
test("says one fact per row, and never an id", async () => {
  pool(
    held([
      anAction("one", {
        kind: "template-edited",
        detail: {
          record: "rec",
          template: "tpl",
          name: "Research",
          destination: "vault",
          capability: "create",
          tag: "route/research",
        },
      }),
      anAction("two", { kind: "tagged", detail: { tag: "design" } }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("Research")).toBeDefined();
  expect(screen.getByText("design")).toBeDefined();
  for (const id of ["rec", "tpl", "vault", "firedByTag", "record"]) {
    expect(screen.queryByText(id)).toBeNull();
  }
});

const VAULT = {
  id: "vault",
  name: "Fiction vault",
  kind: "filesystem",
  settings: {},
  retired: false,
};

test("draws routed with a line saying where it went, which opens the record, and none under tagged", async () => {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/destinations":
        return json(200, { values: [VAULT] });
      default:
        return held([
          anAction("one", {
            kind: "routed",
            detail: {
              record: "rec",
              target: "destination",
              destination: "vault",
              capability: "create",
              pointer: "drafts/note.md",
            },
          }),
          anAction("two", { kind: "tagged", detail: { tag: "design" } }),
        ])(request);
    }
  });
  await client.destinations.load();
  render(Log);
  reading();

  const line = (await screen.findByText("Fiction vault")).closest("a");
  expect(line?.getAttribute("href")).toBe(`/items/${SUBJECT}/records/rec`);
  expect(screen.getAllByRole("link", { name: /Fiction vault/ })).toHaveLength(
    1,
  );
  expect(screen.queryByText("created")).toBeNull();
  expect(asked()).not.toContain("GET /v1/routing/rec/output");
});
test("draws a cancelled delivery as called off, with nothing to take back", async () => {
  pool(
    held([
      anAction("one", {
        kind: "delivery-cancelled",
        detail: {
          record: "rec",
          target: "destination",
          destination: "vault",
          capability: "create",
          template: "tpl",
          tag: "route/research",
        },
      }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("called off")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
});
test("draws a manual mark as manual, and its cancellation as manual mark undone", async () => {
  pool(
    held([
      anAction("one", {
        kind: "routed",
        detail: { record: "rec", target: "user" },
      }),
      anAction("two", {
        kind: "delivery-cancelled",
        detail: { record: "rec", target: "user" },
      }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("manual")).toBeDefined();
  expect(screen.getAllByText("manual mark undone")).toHaveLength(1);
  expect(screen.queryByText("delivery cancelled")).toBeNull();
  expect(screen.queryByText("done")).toBeNull();
  expect(screen.queryByText("undone")).toBeNull();
});

test("draws a manual mark with where it went and its note, as the entry left it", async () => {
  pool(
    held([
      anAction("one", {
        kind: "routed",
        detail: {
          record: "rec",
          target: "user",
          place: { words: "Apple Notes" },
          note: "margins of p.12",
        },
      }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("manual")).toBeDefined();
  expect(screen.getByText("Apple Notes")).toBeDefined();
  expect(screen.getByText("margins of p.12")).toBeDefined();
});

test("draws an amended mark as what it says now, and what it said before", async () => {
  pool(
    held([
      anAction("one", {
        kind: "mark-amended",
        detail: {
          record: "rec",
          place: { words: "obsidian" },
          was: { note: "margins" },
        },
      }),
    ]),
  );
  render(Log);
  reading();

  expect(await screen.findByText("manual amended")).toBeDefined();
  expect(screen.getByText("obsidian")).toBeDefined();
  expect(screen.getByText("was by hand, margins")).toBeDefined();
});

/** On the reader's calendar, as the bands are. */
const local = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).toISOString();

const bandsIn = (container: HTMLElement) =>
  [...container.querySelectorAll("[data-heading]")].map((heading) =>
    heading.textContent?.replace(/\s+/g, " ").trim(),
  );

test("heads each day with how many it holds", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 8, 3, 12));
  pool(
    held([
      anAction("one", { at: local(9, 2, 11, 14) }),
      anAction("two", { at: local(9, 2, 9) }),
      anAction("three", { at: local(9, 1, 9) }),
    ]),
  );
  const { container } = render(Log);
  reading();
  await screen.findAllByText("captured");

  expect(
    [...container.querySelectorAll("[aria-label$='on this day']")].map(
      (count) => count.textContent?.trim(),
    ),
  ).toEqual(["2", "1"]);
});

test("past a week, heads a month once, and each row under it says its day", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 9, 20, 12));
  pool(
    held([
      anAction("one", { at: local(9, 2, 11, 14) }),
      anAction("two", { at: local(9, 1, 9) }),
    ]),
  );
  const { container } = render(Log);
  reading();
  await screen.findAllByText("captured");

  expect(bandsIn(container)).toEqual(["september 2"]);
  expect(screen.getByText("Sep 02")).toBeDefined();
  expect(screen.getByText("Sep 01")).toBeDefined();
});

test("at midnight, moves a day a week old under its month, with no reload", async () => {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
  vi.setSystemTime(new Date(2026, 8, 8, 23, 59, 30));
  pool(
    held([
      anAction("one", { at: local(9, 2, 11, 14) }),
      anAction("two", { at: local(9, 1, 9) }),
    ]),
  );
  const { container } = render(Log);
  reading();
  await screen.findAllByText("captured");
  expect(bandsIn(container)).toEqual(["wednesday 2026-09-02 1", "september 1"]);

  vi.advanceTimersByTime(60_000);

  await vi.waitFor(() => {
    expect(bandsIn(container)).toEqual(["september 2"]);
  });
  expect(screen.getByText("Sep 02")).toBeDefined();
});

/**
 * Emptied at the turn and filled at the answer, a quick answer was a frame
 * with nothing in it: the log flickered.
 */
test("a turned reading holds the last one while it fades, rather than emptying at once", async () => {
  let answer: (() => void) | undefined;
  pool(async (request: Request) => {
    if (routeOf(request) !== "GET /v1/actions")
      return json(200, { values: [] });
    if (!new URL(request.url).searchParams.has("kind")) {
      return json(200, { values: [anAction("one", { kind: "captured" })] });
    }
    await new Promise<void>((resolve) => (answer = resolve));
    return json(200, { values: [anAction("two", { kind: "routed" })] });
  });
  render(Log);
  reading();
  await screen.findByText("captured");

  log.reading("newest-first", undefined, ["routed"]);
  await tick();
  expect(screen.getByText("captured")).toBeDefined();

  await vi.waitFor(() => expect(answer).toBeDefined());
  answer?.();
  await screen.findByText("routed");
  expect(screen.queryByText("captured")).toBeNull();
});

/** Held from a reading nobody is looking at, they would stand under the new one's head. */
test("entering at another reading does not draw the one held from before", async () => {
  pool(async (request: Request) => {
    if (routeOf(request) !== "GET /v1/actions")
      return json(200, { values: [] });
    if (!new URL(request.url).searchParams.has("kind")) {
      return json(200, { values: [anAction("one", { kind: "captured" })] });
    }
    await new Promise(() => undefined);
    return json(200, { values: [] });
  });
  reading();
  await vi.waitFor(() => expect(log.rows).toHaveLength(1));

  render(Log);
  log.reading("newest-first", undefined, ["routed"]);
  await tick();

  expect(screen.queryByText("captured")).toBeNull();
});

/** What the watcher brings moves in; what a read brought stands still. */
test("marks a row the watcher brought as heard, and a row a read brought not", async () => {
  pool(held([anAction("one", { kind: "captured" })]));
  render(Log);
  reading();
  const read = await screen.findByText("captured");

  log.arrived(arriving(anAction("two", { kind: "routed" })));
  const brought = await screen.findByText("routed");

  expect(brought.closest("[data-heard]")).not.toBeNull();
  expect(read.closest("[data-heard]")).toBeNull();
});

test("an opened batch's entry from another day says its day as the batch's row does", async () => {
  pool(held([]));
  const at = new Date(2026, 8, 3, 23, 58).toISOString();
  const later = new Date(2026, 8, 4, 0, 2).toISOString();
  render(BatchRow, {
    id: "b1",
    at,
    dated: true,
    entries: arriving(
      anAction("one", { at, batch: "b1" }),
      anAction("two", { at: later, batch: "b1" }),
    ),
  });

  await fireEvent.click(screen.getByRole("button", { expanded: false }));

  expect(screen.getByText("Sep 04")).toBeDefined();
  expect(screen.queryByText("2026-09-04", { selector: "time" })).toBeNull();
});

test("Everything is a command while the log is narrowed to a view", async () => {
  address.path = "/log";
  pool(held([anAction("one", { kind: "routed" })]));
  render(Log);
  reading();
  await screen.findByText("routed");
  expect(commandOf("clear-filters")).toBeUndefined();

  address.path = "/log?kind=routed";
  log.reading("newest-first", undefined, ["routed"]);
  await taking("filter");
  await taking("clear-filters");
  expect(address.path).toBe("/log?order=newest-first");
});

test("its views and its order are picked by command, each marked while it holds", async () => {
  address.path = "/log";
  pool(held([anAction("one", { kind: "routed" })]));
  render(Log);
  reading();
  await screen.findByText("routed");
  const on = (id: "log-view" | "order") =>
    choicesOf(id)
      .filter((one) => one.on)
      .map((one) => one.label);
  expect(choicesOf("log-view").map((one) => one.label)).toEqual([
    "Routing",
    "Captures",
    "Classification",
    "Pool",
  ]);

  await picking("log-view", "Routing");
  expect(address.path).toContain("kind=routed");
  log.reading("newest-first", undefined, viewNamed("routing").kinds);
  expect(on("log-view")).toEqual(["Routing"]);
  await picking("log-view", "Routing");
  expect(address.path).not.toContain("kind=");

  expect(on("order")).toEqual(["Newest first"]);
  await picking("order", "Oldest first");
  expect(on("order")).toEqual(["Oldest first"]);
  expect(address.path).toContain("order=oldest-first");
});
