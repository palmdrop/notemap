import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import { afterEach, expect, test, vi } from "vitest";
import { commandOf } from "$lib/command/stack.svelte";
import { tick } from "svelte";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, client, pool, sentUrls } from "$testing/pool";
import { choicesOf, picking } from "$testing/command";
import { clipboard, keyboard, viewport } from "$testing/dom";
import { rememberKey } from "$lib/list/order";
import { remember as rememberView } from "$lib/list/view";
import { arriving } from "$lib/list/arrival";
import { NO_MORE_OFFLINE, NOTHING_CAPTURED } from "$lib/status/said";
import { quick } from "$lib/routing/quicking.svelte";
import { forgetSecondTap } from "$lib/input/pick";
import Feed from "./Feed.svelte";

keyboard();

/** Every slide asked for, to tell a row that moved from one drawn still or not at all. */
const slid = vi.hoisted(() => ({
  calls: [] as { node: Element; still: boolean | undefined }[],
}));
vi.mock("$lib/motion/motion", async (actual) => {
  const motion = await actual<typeof import("$lib/motion/motion")>();
  return {
    ...motion,
    slide: (node: Element, params?: Parameters<typeof motion.slide>[1]) => {
      slid.calls.push({ node, still: params?.still });
      return motion.slide(node, params);
    },
  };
});

/** Leaving the surface needs a router, and there is none outside the app. */
const went = vi.hoisted(() => ({ to: [] as string[] }));
vi.mock("$app/navigation", () => ({
  goto: (url: string) => void went.to.push(url),
  replaceState: () => undefined,
}));

vi.mock("$app/state", () => ({
  page: { url: new URL("http://localhost/feed"), route: { id: "/feed" } },
}));

/** A row is selected on its own stamp, which is the row's title. */
function open(at = 0) {
  return fireEvent.click(stamps(false)[at]!);
}

/** The rows' own buttons: the order chooser answers `expanded` too. */
function stamps(expanded: boolean) {
  return screen.queryAllByRole("button", {
    expanded,
    name: /^\d{4}-\d{2}-\d{2}/,
  });
}

afterEach(() => {
  forgetSecondTap();
  quick.close();
  slid.calls = [];
  went.to = [];
  localStorage.clear();
});

/** The three rows' words, top first, as drawn. */
function drawn() {
  return ["one", "two", "three"].sort((a, b) =>
    screen.getByText(a).compareDocumentPosition(screen.getByText(b)) &
    Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1,
  );
}

function held(...values: Record<string, unknown>[]) {
  return (request: Request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, { values })
      : json(200, { values: [] });
}

test("draws what the pool holds", async () => {
  pool(held(anItem("one"), anItem("two")));

  render(Feed);

  expect(await screen.findByText("one")).toBeDefined();
  expect(await screen.findByText("two")).toBeDefined();
});

test("says an archived row is discarded, and offers the way back", async () => {
  pool(
    held(
      anItem("gone", { archived: { archivedAt: "2026-08-17T07:15:00.000Z" } }),
    ),
  );

  render(Feed);

  expect(await screen.findByText("Discarded")).toBeDefined();
  await open();

  const undiscard = commandOf("undiscard");
  if (undiscard !== undefined && "run" in undiscard) await undiscard.run();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/gone/unarchive");
  });
});

test("keeps tags editable on a finished row", async () => {
  pool(
    held(
      anItem("gone", { archived: { archivedAt: "2026-08-17T07:15:00.000Z" } }),
    ),
  );

  render(Feed);
  await screen.findByText("Discarded");
  await open();

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const field = screen.getByLabelText("Add a tag");
  await fireEvent.input(field, { target: { value: "reading" } });
  await fireEvent.keyDown(field, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/gone/tag");
  });
});

/**
 * The set is the pool's, not the row's, so a tag added on one row has to reach
 * the field on every other one — which is the whole reason it is read again
 * once classification drains.
 */
test("offers a tag added on one row in the field on another", async () => {
  let tagged = false;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/feed") {
      return json(200, { values: [anItem("one"), anItem("two")] });
    }
    if (route === "GET /v1/tags") {
      return json(200, {
        values: tagged ? [{ name: "reading", items: 1, unprocessed: 1 }] : [],
      });
    }
    if (route === "POST /v1/items/one/tag") {
      tagged = true;
      return json(200, anItem("one"));
    }
    return json(200, { values: [] });
  });

  await client.tags.load();
  render(Feed);
  await screen.findByText("one");

  await open(0);
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const field = screen.getByRole("combobox", { name: "Add a tag" });
  await fireEvent.input(field, { target: { value: "reading" } });
  await fireEvent.keyDown(field, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });

  // The other row, which selecting is what puts the `+` on.
  await fireEvent.blur(field);
  await open(0);
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));

  await vi.waitFor(() => {
    expect(screen.getByRole("option", { name: "reading" })).toBeDefined();
  });
});

test.each(["Add a tag", "remove reading"])(
  "t with the focus on the `%s` of a row that is not selected opens that row's line",
  async (name) => {
    const carrying = (id: string) =>
      anItem(id, {
        tags: [
          {
            name: "reading",
            by: { kind: "person" },
            addedAt: "2026-08-17T07:15:00.000Z",
          },
        ],
      });
    pool(held(carrying("one"), carrying("two")));
    render(Feed);
    await screen.findByText("two");
    await open(0);

    const row = document.querySelector("[data-row='two']") as HTMLElement;
    await fireEvent.pointerDown(row);
    await fireEvent.pointerEnter(row);
    (await within(row).findByRole("button", { name })).focus();
    await fireEvent.keyDown(document.activeElement!, { key: "t" });

    const line = await screen.findByRole("combobox", { name: "Add a tag" });
    expect(row.contains(line)).toBe(true);
  },
);

test("says where a routed row went, without asking for its records", async () => {
  pool((request) => {
    if (routeOf(request) === "GET /v1/feed") {
      return json(200, {
        values: [
          anItem("sent", {
            routing: {
              records: 2,
              pending: 1,
              to: [
                { kind: "destination", destination: "vault-1" },
                { kind: "user" },
              ],
              templates: [],
            },
          }),
        ],
      });
    }
    if (routeOf(request) === "GET /v1/destinations") {
      return json(200, {
        values: [
          {
            id: "vault-1",
            name: "Fiction",
            kind: "filesystem",
            settings: {},
            retired: false,
          },
        ],
      });
    }
    return json(200, { values: [] });
  });

  // The layout reads the destinations once, and every surface names them from it.
  await client.destinations.load();
  render(Feed);

  // One of the two records has not been carried out: the lines say so, and
  // no word over them repeats what the lines say.
  const waiting = await screen.findByRole("img", { name: "1 pending" });
  expect(waiting.closest(".mt-2")?.textContent?.replace(/\s+/g, " ")).toMatch(
    /Fiction.*Manual/,
  );
  expect(screen.queryByText("retrying")).toBeNull();
  expect(screen.queryByText("routed")).toBeNull();
  expect(asked()).not.toContain("GET /v1/items/sent/routing");
});

test("says a destination it has not read is one, rather than saying its id", async () => {
  pool(
    held(
      anItem("sent", {
        routing: {
          records: 1,
          pending: 0,
          to: [{ kind: "destination", destination: "vault-1" }],
          templates: [],
        },
      }),
    ),
  );

  render(Feed);

  expect(await screen.findByText("a destination")).toBeDefined();
});

test("marks a revision as one without opening it", async () => {
  pool(held(anItem("later", { revisionOf: "earlier" })));

  render(Feed);

  expect(
    await screen.findByText("Revision of an earlier capture"),
  ).toBeDefined();
});

test("says an archived row is discarded and still pending", async () => {
  const transport = pool(
    held(
      anItem("gone", { archived: { archivedAt: "2026-08-17T07:15:00.000Z" } }),
    ),
  );

  render(Feed);
  await screen.findByText("Discarded");
  transport.unreachable(true);
  await open();

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const field = screen.getByLabelText("Add a tag");
  await fireEvent.input(field, { target: { value: "reading" } });
  await fireEvent.keyDown(field, { key: "Enter" });

  expect(
    await screen.findByRole("img", { name: "waiting to send" }),
  ).toBeDefined();
  expect(screen.getByText("Discarded")).toBeDefined();
});

test("says nothing in the register about a feed the pool has not answered for", async () => {
  const transport = pool(held(anItem("one")));
  transport.unreachable(true);

  render(Feed);
  await screen.findByText(NO_MORE_OFFLINE);

  // The chrome carries the offline mark, the foot says what it costs; the
  // register repeats neither that nor what the surface is drawn from.
  expect(screen.queryByText("feed")).toBeNull();
  expect(screen.queryByText("the daemon is not reachable")).toBeNull();
  expect(screen.queryByText(NOTHING_CAPTURED)).toBeNull();
});

test("says nothing was captured only once the pool has answered for the feed", async () => {
  const transport = pool(held());
  transport.unreachable(true);

  render(Feed);
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/feed");
  });
  expect(screen.queryByText(NOTHING_CAPTURED)).toBeNull();

  transport.unreachable(false);
  await client.loadFeed();

  expect(await screen.findByText(NOTHING_CAPTURED)).toBeDefined();
});

test("selects a row in place, with what the queue's row offers through the keys", async () => {
  pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");
  await open();

  expect(commandOf("process")).toBeDefined();
  const opening = commandOf("open");
  expect(opening !== undefined && "href" in opening ? opening.href : "").toBe(
    "/items/one",
  );
});

test("offers a routed row's Edit, which makes a revision of it", async () => {
  pool(
    held(
      anItem("sent", {
        routing: {
          records: 1,
          pending: 0,
          to: [{ kind: "user" }],
          templates: [],
        },
      }),
    ),
  );

  render(Feed);
  await screen.findByText("sent");
  await open();

  expect(commandOf("edit")).toBeDefined();
});

test("reads a row's records only once it is opened", async () => {
  pool((request) => {
    if (routeOf(request) === "GET /v1/feed") {
      return json(200, {
        values: [
          anItem("sent", {
            routing: {
              records: 1,
              pending: 0,
              to: [{ kind: "destination", destination: "vault-1" }],
              templates: [],
            },
          }),
        ],
      });
    }
    if (routeOf(request) === "GET /v1/items/sent/routing") {
      return json(200, {
        values: [
          {
            id: "record-1",
            item: "sent",
            target: {
              kind: "destination",
              destination: "vault-1",
              capability: "create",
              arguments: {},
            },
            state: "delivered",
            at: "2026-08-17T07:15:00.000Z",
            pointer: "notes/decisions.md",
          },
        ],
      });
    }
    return json(200, { values: [] });
  });

  render(Feed);
  await screen.findByText("sent");
  expect(asked()).not.toContain("GET /v1/items/sent/routing");

  await open();

  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/items/sent/routing");
  });
  const line = await screen.findByRole("link", {
    name: /vault-1|a destination/,
  });
  expect(line.getAttribute("href")).toBe("/items/sent/records/record-1");
});

/**
 * A trigger tag whose template's record still stands cannot be taken off from
 * a row either, since the pool would refuse it — so the row draws it inert
 * rather than as a control that presses into a refusal.
 */
test("draws a trigger tag that filed the item as inert on the row", async () => {
  const RESEARCH = {
    id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a80",
    name: "research",
    destination: "vault-1",
    capability: "create",
    arguments: {},
    triggerTag: "route/research",
  };
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/feed") {
      return json(200, {
        values: [
          anItem("sent", {
            tags: [
              {
                name: "route/research",
                by: { kind: "person" },
                addedAt: "2026-08-17T10:00:00.000Z",
              },
            ],
            routing: {
              records: 1,
              pending: 0,
              to: [{ kind: "destination", destination: "vault-1" }],
              templates: [RESEARCH.id],
            },
          }),
        ],
      });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    return json(200, { values: [] });
  });
  await client.templates.load();

  render(Feed);
  await screen.findByText("sent");
  await open();

  const tag = screen.getByText("research");
  expect(tag.tagName).toBe("SPAN");
  expect(screen.queryByRole("button", { name: /research/ })).toBeNull();
});

test("read by when rows were processed, a row marked processed waits where it stood while selected, then goes first", async () => {
  rememberKey("processed");
  const at = (hour: number) =>
    `2026-09-12T${String(hour).padStart(2, "0")}:00:00.000Z`;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/feed")
      return json(200, {
        values: [
          anItem("three", { createdAt: at(10) }),
          anItem("two", { createdAt: at(9) }),
          anItem("one", { createdAt: at(8) }),
        ],
      });
    if (route.endsWith("/mark-processed"))
      return json(200, {
        id: "record-1",
        item: "two",
        target: { kind: "user" },
        state: "delivered",
        at: at(12),
      });
    return json(200, { values: [] });
  });

  render(Feed);
  await screen.findByText("one");
  const sent = sentUrls().find((url) => url.includes("/v1/feed"));
  expect(new URL(sent ?? "http://x").searchParams.get("by")).toBe("processed");

  await open(1);
  await client.routing.markProcessed("two");
  await tick();
  expect(drawn()).toEqual(["three", "two", "one"]);

  await fireEvent.keyDown(window, { key: "Escape" });
  await vi.waitFor(() => expect(drawn()).toEqual(["two", "three", "one"]));
});

test("come back to, the feed has the row it was left with selected, and walks on from it", async () => {
  pool(held(anItem("three"), anItem("two"), anItem("one")));
  render(Feed);
  await screen.findByText("two");
  await open(1);

  cleanup();
  arriving("popstate");
  render(Feed);
  await screen.findByText("two");

  await vi.waitFor(() => {
    expect(stamps(true)).toHaveLength(1);
  });
  await fireEvent.keyDown(window, { key: "j" });
  await vi.waitFor(() => {
    expect(
      within(screen.getByText("one").closest("[data-row]") as HTMLElement)
        .getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ })
        .getAttribute("aria-expanded"),
    ).toBe("true");
  });
});

test("read by when rows were processed, a row selected after another stays where it is", async () => {
  rememberKey("processed");
  pool((request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, {
          values: [anItem("three"), anItem("two"), anItem("one")],
        })
      : json(200, { values: [] }),
  );

  render(Feed);
  await screen.findByText("one");

  await open(0);
  await fireEvent.keyDown(window, { key: "Escape" });
  await open(2);
  await tick();
  expect(drawn()).toEqual(["three", "two", "one"]);

  await open(0);
  await tick();
  expect(drawn()).toEqual(["three", "two", "one"]);
});

test("read by when rows were processed, a selected row is drawn where a turned feed puts it", async () => {
  rememberKey("processed");
  pool((request) => {
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    const values = [anItem("three"), anItem("two"), anItem("one")];
    const oldest =
      new URL(request.url).searchParams.get("order") === "oldest-first";
    return json(200, { values: oldest ? values.reverse() : values });
  });

  render(Feed);
  await screen.findByText("one");

  await open(0);
  await tick();
  await client.loadFeed("oldest-first", "processed");
  await vi.waitFor(() => expect(drawn()).toEqual(["one", "two", "three"]));
});

test("on a phone a feed row swiped right stands open on nothing: Manual and Discard are the queue's", async () => {
  viewport(390);
  pool(held(anItem("one")));
  render(Feed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  await fireEvent.pointerDown(row, { pointerType: "touch", clientX: 100 });
  await fireEvent.pointerMove(row, { pointerType: "touch", clientX: 250 });

  expect(
    row.parentElement?.querySelector('[data-uncovered="by-hand"]'),
  ).toBeNull();
  expect((row as HTMLElement).style.translate).toBe("");
  await fireEvent.pointerUp(row, { pointerType: "touch", clientX: 250 });
});

test("on a phone a feed's index line swipes left to the route, and right onto nothing", async () => {
  viewport(390);
  pool(held(anItem("one")));
  rememberView("index");
  render(Feed);
  await screen.findByText("one");
  const line = document.querySelector('[data-line="one"]')!;

  await fireEvent.pointerDown(line, { pointerType: "touch", clientX: 100 });
  await fireEvent.pointerMove(line, { pointerType: "touch", clientX: 250 });
  expect(
    line.parentElement?.querySelector('[data-uncovered="by-hand"]'),
  ).toBeNull();
  expect((line as HTMLElement).style.translate).toBe("");
  await fireEvent.pointerUp(line, { pointerType: "touch", clientX: 250 });

  await fireEvent.pointerDown(line, { pointerType: "touch", clientX: 300 });
  await fireEvent.pointerMove(line, { pointerType: "touch", clientX: 280 });
  await fireEvent.pointerMove(line, { pointerType: "touch", clientX: 180 });
  await fireEvent.pointerUp(line, { pointerType: "touch", clientX: 180 });
  expect(quick.item).toBe("one");
});

test("when wide a hovered row offers Copy, and nothing else beside its words", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  clipboard(writeText);
  pool(held(anItem("one")));
  render(Feed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.pointerEnter(row);
  const beside = within(row).getByRole("button", { name: "Copy" });
  expect(within(row).queryByRole("button", { name: "Manual" })).toBeNull();
  await fireEvent.click(beside);

  await vi.waitFor(() => {
    expect(writeText).toHaveBeenCalledWith("one");
  });
});

test("when wide a key takes Copy from a row under a still pointer, until the pointer moves", async () => {
  clipboard();
  pool(held(anItem("one"), anItem("two"), anItem("three")));
  render(Feed);
  const row = (await screen.findByText("three")).closest(
    "[data-row]",
  ) as HTMLElement;
  const offered = () =>
    within(row).queryByRole("button", { name: "Copy" }) !== null;

  await fireEvent.pointerOver(row, { screenX: 10, screenY: 10 });
  await fireEvent.pointerEnter(row, { screenX: 10, screenY: 10 });
  expect(offered()).toBe(true);

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.pointerMove(row, { screenX: 10, screenY: 10 });
  expect(offered()).toBe(false);

  await fireEvent.pointerMove(row, { screenX: 12, screenY: 10 });
  expect(offered()).toBe(true);
});

test("when wide a feed row with no words to copy still holds the column Copy stands in", async () => {
  clipboard();
  const wordless = anItem("bare", {
    payload: { type: "note", content: { text: "" }, metadata: {}, assets: [] },
  });
  pool(held(anItem("one"), wordless));
  render(Feed);
  await screen.findByText("one");

  const besides = [...document.querySelectorAll("[data-row]")].map(
    (row) => row.querySelector("[data-body]")?.children.length,
  );
  expect(besides).toEqual([2, 2]);
});

test("a feed row open for editing offers no Copy, whose words would be the saved ones", async () => {
  clipboard();
  pool(held(anItem("one")));
  render(Feed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.click(stamps(false)[0]!);
  await fireEvent.keyDown(window, { key: "e" });
  await screen.findByLabelText("What it says");
  await fireEvent.pointerEnter(row);

  expect(within(row).queryByRole("button", { name: "Copy" })).toBeNull();
});

test("its order is picked by command: the end, and the time it is read by", async () => {
  pool(held(anItem("one")));
  render(Feed);
  await screen.findByText("one");
  const on = () =>
    choicesOf("order")
      .filter((one) => one.on)
      .map((one) => one.label);
  expect(on()).toEqual(["Newest first", "When captured"]);

  await picking("order", "When processed");
  await vi.waitFor(() =>
    expect(on()).toEqual(["Newest first", "When processed"]),
  );
  await picking("order", "Oldest first");
  await vi.waitFor(() =>
    expect(on()).toEqual(["Oldest first", "When processed"]),
  );
  expect(sentUrls().at(-1)).toContain("by=processed");
});
