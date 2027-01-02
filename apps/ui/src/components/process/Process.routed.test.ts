import { fireEvent, screen, within } from "@testing-library/svelte";
import { taking } from "$testing/command";
import { commandOf } from "$lib/command/stack.svelte";
import { quick } from "$lib/routing/quicking.svelte";
import { expect, test, vi } from "vitest";
import {
  anItem,
  asked as sentTo,
  json,
  routeOf,
} from "@notemap/client/testing";
import { viewport } from "$testing/dom";
import { markInSheet } from "$testing/manual";
import { asked, client, pool } from "$testing/pool";
import { cancelRouting } from "$lib/routing/firing";
import { firings } from "$lib/routing/firings.svelte";
import { notices } from "$lib/status/notices.svelte";
import { heading } from "$lib/frame/heading.svelte";
import { went } from "./app.fixture";
import {
  left,
  WHEN,
  VAULT,
  describes,
  CREATE,
  APPEND,
  aDestination,
  aCapture,
  draw,
  choose,
  described,
  stayed,
  commit,
  RESEARCH,
  RESOLVED,
  routing,
  serving,
  aTarget,
  holding,
  onScreen,
  held,
  onPhone,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

onPhone();

const UNTIL = "2026-09-03T10:00:05.000Z";

/** Taken back from where it was made, while nothing has been attempted. */
test("offers cancel under the head while the route just made is pending", async () => {
  routing({
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    // Still open whenever this runs.
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: aTarget,
  });
  // The surface draws the client's own copy, which a route then folds into.
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/u/cancel");
  });
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));
});

/** A pending record the shell routed, its window closing `after` milliseconds from now. */
function routedPending(after: number) {
  routing({
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + after).toISOString(),
    state: "pending",
    target: aTarget,
  });
}

/** A pending record the shell routed, by hand or by a template, which the pool cancels when asked. */
function routingToDrafts() {
  let cancelled = false;
  const record = {
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: {
      kind: "destination",
      destination: VAULT,
      capability: "create",
      arguments: { directory: "drafts" },
    },
  };
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, RESOLVED);
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "POST /v1/items/one/route") return json(200, record);
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: cancelled ? [] : [record] });
    }
    if (route === "POST /v1/routing/u/cancel") {
      cancelled = true;
      return new Response(null, { status: 204 });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** What the check reads back, fact by fact. */
const checked = () =>
  [...document.querySelectorAll("[data-step=check] [data-fact]")].map((one) =>
    one.textContent.replace(/\s+/g, " ").trim(),
  );

/** Every route the page sent, as the pool was asked it. */
const routesSent = (transport: ReturnType<typeof pool>) =>
  Promise.all(
    sentTo(transport)
      .filter((request) => routeOf(request) === "POST /v1/items/one/route")
      .map(async (request) => (await request.clone().json()) as unknown),
  );

test("Cancel inside the window goes back to the check with every fact as it was, and Route sends again", async () => {
  viewport(390);
  const transport = routingToDrafts();
  await client.item("one");

  draw();
  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await fireEvent.input(await described(), { target: { value: "drafts" } });
  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  const before = checked();
  expect(before.join(" ")).toContain("drafts");

  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
  expect(asked()).toContain("POST /v1/routing/u/cancel");
  expect(screen.queryByText("and then")).toBeNull();
  expect(checked()).toEqual(before);

  await commit();
  await vi.waitFor(async () =>
    expect(await routesSent(transport)).toHaveLength(2),
  );
  const [first, second] = await routesSent(transport);
  expect(second).toEqual(first);
  viewport(1024);
});

test("Cancel back into the steps leaves the route begun again, so leaving asks", async () => {
  viewport(390);
  try {
    routingToDrafts();
    await client.item("one");
    draw();
    await choose("Vault");
    await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
    await fireEvent.input(await described(), { target: { value: "drafts" } });
    await fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await commit();
    await fireEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
    went.to = [];

    await fireEvent.keyDown(window, { key: "Escape" });

    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(left()).toBeUndefined();
  } finally {
    viewport(1024);
  }
});

/** The form's answers, question by question. */
const answers = () =>
  [...document.querySelectorAll("button[data-stop]")].map((one) =>
    one.textContent.replace(/\s+/g, " ").trim(),
  );

const taken = async (name: string) =>
  fireEvent.click(
    await screen.findByRole("option", { name: new RegExp(`^${name}`) }),
  );

test.each(["cancel", "Cancel"])(
  "%s, when wide, goes back into the form with every answer as it was",
  async (cancel) => {
    viewport(1024);
    const transport = routingToDrafts();
    await client.item("one");

    draw();
    await taken("Vault");
    await fireEvent.input(
      await screen.findByRole("combobox", { name: "directory" }),
      { target: { value: "drafts" } },
    );
    await taken("drafts");
    await vi.waitFor(() => expect(answers().join()).toContain("drafts"));
    await taken("no filename");
    await vi.waitFor(() => expect(answers()).toHaveLength(4));
    const before = answers();

    await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    expect(await screen.findByText("and then")).toBeDefined();

    await fireEvent.click(await screen.findByRole("button", { name: cancel }));
    await vi.waitFor(() => expect(screen.queryByText("and then")).toBeNull());
    expect(asked()).toContain("POST /v1/routing/u/cancel");
    expect(answers()).toEqual(before);

    await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
    await vi.waitFor(async () =>
      expect(await routesSent(transport)).toHaveLength(2),
    );
    const [first, second] = await routesSent(transport);
    expect(second).toEqual(first);
  },
);

test("Cancel inside the window gives a template's route back as the template's", async () => {
  viewport(1024);
  const transport = routingToDrafts();
  await client.item("one");

  draw();
  await taken("research");
  await vi.waitFor(() =>
    expect(held(screen.getByRole("button", { name: "Route" }))).toBe(false),
  );
  const before = answers();

  await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
  await screen.findByText("and then");
  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(screen.queryByText("and then")).toBeNull());
  expect(answers()).toEqual(before);

  await fireEvent.keyDown(window, { key: "Enter", ctrlKey: true });
  await vi.waitFor(async () =>
    expect(await routesSent(transport)).toHaveLength(2),
  );
  const [first, second] = await routesSent(transport);
  expect(first).toEqual(expect.objectContaining({ template: RESEARCH.id }));
  expect(second).toEqual(first);
});

test("a route called off anywhere says so on the routed state, not that it is sending", async () => {
  routedPending(60_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  // As the status line, a row's window or the log would.
  await cancelRouting("u", "one", "Vault");
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));

  expect(screen.getByText("and then")).toBeDefined();
  expect(screen.queryByText(/Sending to Vault/)).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("Routing cancelled");
});

test("Cancel while the pool retries calls the route off and stays on the routed state", async () => {
  routedPending(-1_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() =>
    expect(firings.open.map((one) => one.record)).toEqual(["u"]),
  );
  firings.retrying("u");

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));

  expect(screen.getByText("and then")).toBeDefined();
  expect(screen.queryByText(/Sending to Vault/)).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("Routing cancelled");
});

test("offers nothing once the window has closed, while the delivery is attempted", async () => {
  routedPending(1_200);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();

  expect(await screen.findByRole("button", { name: "Cancel" })).toBeDefined();
  await vi.waitFor(
    () => expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
    { timeout: 3_000 },
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(firings.open.map((one) => one.record)).toEqual(["u"]);
});

test("offers cancel once the pool says it will try the delivery again", async () => {
  routedPending(-1_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() =>
    expect(firings.open.map((one) => one.record)).toEqual(["u"]),
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

  firings.retrying("u");

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/u/cancel");
  });
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));
});

test("the offer goes once the route lands", async () => {
  routedPending(60_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  expect(await screen.findByRole("button", { name: "Cancel" })).toBeDefined();

  // What the status line does on reading the landing from the log.
  firings.closed("u");

  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
});

/** Where it landed is the log's to say; until then it is a route in flight. */
test("draws the route in flight with its window, and stays for a second place", async () => {
  routing({
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: UNTIL,
    state: "pending",
    target: aTarget,
  });

  draw();
  await choose(/Vault/);
  await commit();

  await stayed();
  expect(firings.open.at(-1)).toMatchObject({
    record: "r",
    item: "one",
    name: "Vault",
    until: Date.parse(UNTIL),
    href: "/items/one",
  });
  expect(notices.shown).toHaveLength(0);

  await choose("Route it somewhere else too");
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() => {
    expect(
      asked().filter((each) => each === "POST /v1/items/one/route"),
    ).toHaveLength(2);
  });
});

/** The next unprocessed item in the queue's order, which is what a queue worked from one end is. */
test("advances to the next item in the queue after a decision, and esc returns selected", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("one"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(left()).toBe("/");

  await fireEvent.keyDown(window, { key: "]" });
  expect(left()).toBe("/items/two/process");
  await fireEvent.keyDown(window, { key: "[" });
  expect(left()).toBe("/items/two/process");

  await choose("Manual");
  await markInSheet();
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

/** A decision takes the item off the queue first; the row after it is still the one to go to. */
test("advances to the row after this one, not the top of the queue", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("zero"), anItem("one"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await markInSheet();
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

/** An item that was never on the queue — reached from the feed — goes on from the top. */
test("goes to the first queued item after deciding one that was not on the queue", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("zero"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await markInSheet();
  await vi.waitFor(() => {
    expect(left()).toBe("/items/zero/process");
  });
});

/** The queue is read a page at a time; the end of the page is not the end of the queue. */
test("reads the next page before returning to a queue that has more", async () => {
  let pages = 0;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "POST /v1/items/one/mark-processed") {
      return json(200, {
        id: "rec",
        item: "one",
        at: WHEN,
        state: "delivered",
        target: { kind: "user" },
      });
    }
    if (route === "GET /v1/queue") {
      pages += 1;
      return pages === 1
        ? json(200, {
            values: [anItem("zero"), anItem("one")],
            next: "/v1/queue?after=one",
          })
        : json(200, { values: [anItem("two")] });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.enter("queue");

  draw();
  await choose("Manual");
  await markInSheet();
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

test("returns to the queue when nothing is left", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("one")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await markInSheet();
  await vi.waitFor(() => {
    expect(left()).toBe("/");
  });
});

test("a refusal stays at the control, and the corner is left alone", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(APPEND));
    }
    if (route === "POST /v1/items/one/route") {
      return json(400, { error: { code: "arguments-invalid" } });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  await commit();

  await screen.findByText(/that destination needs different arguments/);
  expect(left()).toBeUndefined();
  expect(notices.shown).toHaveLength(0);
});

test("routing is said on route itself, and nothing appears under the sections", async () => {
  const releases = holding("POST /v1/items/one/route");
  draw();
  await choose(/Vault/);
  await fireEvent.input(await described(), { target: { value: "inbox" } });
  await commit();

  const button = screen.getByRole("button", { name: "Route" });
  await vi.waitFor(() => {
    expect(button.getAttribute("aria-busy")).toBe("true");
  });
  expect(screen.queryByText("routing…")).toBeNull();

  releases.forEach((release) =>
    release(
      json(200, { id: "r", item: "one", state: "delivered", target: {} }),
    ),
  );
  expect(
    await screen.findByRole("button", { name: "Next item" }),
  ).toBeDefined();
});

test("says where the item has gone already, on one line under its stamp", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, {
        values: [
          {
            id: "r1",
            item: "one",
            at: WHEN,
            state: "delivered",
            target: {
              kind: "destination",
              destination: VAULT,
              capability: "create-or-append",
              arguments: { path: "journal/deep/2026-09-13.md" },
            },
          },
        ],
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  viewport(1024);
  draw(
    aCapture({
      routing: {
        records: 1,
        pending: 0,
        to: [{ kind: "destination", destination: VAULT }],
        templates: [],
      },
    }),
  );

  const place = await screen.findByText("…/2026-09-13.md");
  const line = place.closest<HTMLElement>(".truncate");
  if (line === null) throw new Error("the place is not on the routing line");
  // The destination is told from the place by weight, not by a mark between them.
  expect(within(line).getByText("Vault").tagName).toBe("STRONG");
  expect(line.getAttribute("title")).toBe("journal/deep/2026-09-13.md");
});

test("after routing the steps give way to the routed state, and Next item moves on", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      until: new Date(Date.now() + 60_000).toISOString(),
      state: "pending",
      target: aTarget,
    },
    [aCapture(), aCapture({ id: "two" })],
  );
  await client.loadQueue();

  draw();
  await choose(/Vault/);
  await commit();

  expect(await screen.findByText("and then")).toBeDefined();
  await vi.waitFor(() => expect(heading.current?.title).toBe("routed"));
  expect(
    screen.getByRole("link", { name: /Open the item/ }).getAttribute("href"),
  ).toBe("/items/one");
  expect(screen.getByText(/Routing to Vault/)).toBeDefined();

  await fireEvent.click(screen.getByRole("button", { name: "Next item" }));
  await vi.waitFor(() => expect(left()).toBe("/items/two/process"));
});

test("what was just routed is taken back by command", async () => {
  routedPending(60_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  await taking("cancel-route");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/u/cancel");
  });
});

test("] after a route is Next item, back to the queue where nothing is left", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [aCapture()],
  );
  await client.loadQueue();

  draw();
  await choose(/Vault/);
  await commit();
  await screen.findByRole("button", { name: "Next item" });

  await fireEvent.keyDown(window, { key: "]" });
  await vi.waitFor(() => expect(left()).toBe("/"));
});

test("D discards from the route page, m opens Manual, and neither is there once it is routed", async () => {
  serving({ description: describes(APPEND) });
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);

  expect(commandOf("discard")?.on).toMatchObject({ kind: "capture" });
  await fireEvent.keyDown(window, { key: "m" });
  await vi.waitFor(() => expect(quick.mode).toMatchObject({ kind: "manual" }));
  quick.close();

  await commit();
  await stayed();
  expect(commandOf("discard")).toBeUndefined();
  expect(commandOf("manual")).toBeUndefined();
  expect(asked()).not.toContain("POST /v1/items/one/archive");
});

test("D on the route page discards the capture", async () => {
  serving();
  draw();
  await screen.findByRole("button", { name: "Discard" });

  await fireEvent.keyDown(window, { key: "D", shiftKey: true });
  await vi.waitFor(() =>
    expect(asked()).toContain("POST /v1/items/one/archive"),
  );
});
