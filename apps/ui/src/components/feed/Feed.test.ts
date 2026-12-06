import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { commandOf } from "$lib/command/stack.svelte";
import { tick } from "svelte";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { asked, client, pool, sentUrls } from "$testing/pool";
import { keyboard, online, viewport } from "$testing/dom";
import { remember, rememberKey } from "$lib/order";
import { remember as rememberView } from "$lib/view";
import { NO_MORE_OFFLINE, NOTHING_CAPTURED } from "$lib/said";
import { quick } from "$lib/quicking.svelte";
import { forgetSecondTap } from "$lib/pick";
import { arriving } from "$lib/arrival";
import { drawing } from "$lib/shown.svelte";
import { PAGE } from "@notemap/client";
import Feed from "./Feed.svelte";
import Headed from "./Feed.fixture.svelte";

keyboard();

/** Every slide asked for, to tell a row that moved from one drawn still or not at all. */
const slid = vi.hoisted(() => ({
  calls: [] as { node: Element; still: boolean | undefined }[],
}));
vi.mock("$lib/motion", async (actual) => {
  const motion = await actual<typeof import("$lib/motion")>();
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

/** A row the feed gains while it is read slides in; what the pool's read brought draws still. */
test.each(["timeline", "index"] as const)(
  "a row captured meanwhile slides in, in the %s",
  async (view) => {
    rememberView(view);
    pool(held(anItem("one")));

    render(Feed);
    await screen.findByText("one");
    expect(slid.calls.some((call) => call.still === false)).toBe(false);

    await client.capture({ channel: "web-manual", text: "written meanwhile" });
    await screen.findByText("written meanwhile");
    expect(
      slid.calls.some(
        (call) =>
          call.still === false &&
          call.node.textContent?.includes("written meanwhile"),
      ),
    ).toBe(true);
  },
);

test("the view is chosen in the filter, and v turns it", async () => {
  pool(held(anItem("one")));

  const { container } = render(Feed);
  await screen.findByText("one");
  expect(container.querySelector("[data-rail]")).not.toBeNull();

  await fireEvent.keyDown(window, { key: "f" });
  await fireEvent.click(await screen.findByRole("radio", { name: "Index" }));
  expect(container.querySelector("[data-rail]")).toBeNull();
  expect(localStorage.getItem("notemap:view")).toBe("index");
  await fireEvent.click(screen.getByRole("button", { name: /^Show/ }));

  await fireEvent.keyDown(window, { key: "v" });
  expect(container.querySelector("[data-rail]")).not.toBeNull();
  expect(localStorage.getItem("notemap:view")).toBe("timeline");
});

test("an index line opens into its whole row in place, without sliding", async () => {
  rememberView("index");
  pool(
    held(
      anItem("gone", { archived: { archivedAt: "2026-08-17T07:15:00.000Z" } }),
    ),
  );

  const { container } = render(Feed);
  await screen.findByText("gone");

  await open();
  expect(container.querySelector("[data-rail][data-selected]")).not.toBeNull();
  expect(screen.getByText("Discarded")).toBeDefined();
  expect(commandOf("undiscard")).toBeDefined();
  expect(slid.calls.some((call) => call.still === false)).toBe(false);

  await fireEvent.keyDown(window, { key: "Enter" });
  expect(quick.item).toBe("gone");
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
  await open(0);
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));

  await vi.waitFor(() => {
    expect(screen.getByRole("option", { name: "reading" })).toBeDefined();
  });
});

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

test("reads from the end the reader last chose, not the one the feed defaults to", async () => {
  remember("feed", "oldest-first");
  const transport = pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");

  const read = transport.sent.find(
    (request) => routeOf(request) === "GET /v1/feed",
  );
  expect(new URL(read!.url).searchParams.get("order")).toBe("oldest-first");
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

test("offers no page it cannot fetch while the pool is out of reach", async () => {
  const transport = pool((request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, { values: [anItem("one")], next: "/v1/feed?after=one" })
      : json(200, { values: [] }),
  );

  render(Feed);
  expect(
    await screen.findByRole("button", { name: "Load more" }),
  ).toBeDefined();

  transport.unreachable(true);
  await client.loadFeed();

  expect(await screen.findByText(NO_MORE_OFFLINE)).toBeDefined();
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
});

test("says nothing in the foot of a feed read to the end", async () => {
  pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

  // There is no next page to be denied, so being out of reach costs nothing.
  online(false);
  await tick();
  expect(screen.queryByText(NO_MORE_OFFLINE)).toBeNull();
});

test("draws the read the pool refused", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(400, { error: { code: "bad-position" } })
      : json(200, { values: [] }),
  );

  render(Feed);

  expect(
    await screen.findByText("the app lost its place in the list; reload"),
  ).toBeDefined();
  expect(screen.getAllByText("feed")).toHaveLength(1);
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

test("when wide a double click goes nowhere, and leaves the row selected", async () => {
  pool(held(anItem("one")));

  render(Feed);
  const body = await screen.findByText("one");

  await fireEvent.click(body, { detail: 1 });
  await fireEvent.click(body, { detail: 2 });
  await fireEvent.dblClick(body);

  expect(quick.item).toBeUndefined();
  // When wide the first click selects; the second of a double neither
  // deselects nor opens.
  expect(went.to).toEqual([]);
  expect(stamps(true)).toHaveLength(1);
});

test("puts the view back where the reader left it to read one item", async () => {
  pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 320 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));

  cleanup();
  arriving("popstate");
  render(Feed);

  await vi.waitFor(() => {
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 320 });
  });
});

test("keeps the place it was left at while it is drawn, whatever scrolls meanwhile", async () => {
  const many = [...Array(PAGE + 5).keys()].map((at) =>
    anItem(`row-${String(at)}`),
  );
  pool(held(...many));
  render(Feed);
  await screen.findByText("row-0");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 320 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));

  cleanup();
  arriving("popstate");
  render(Feed);
  // The page put back where it was, while it is still only a skeleton tall.
  Object.defineProperty(window, "scrollY", { configurable: true, value: 40 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));

  await screen.findByText("row-0");
  await vi.waitFor(() => {
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 320 });
  });
  expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 40 });
});

test("comes to the feed at the top, read again from its first page", async () => {
  pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 320 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));

  cleanup();
  render(Feed);
  await screen.findByText("one");

  await vi.waitFor(() => {
    expect(asked().filter((route) => route === "GET /v1/feed")).toHaveLength(2);
  });
  expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 320 });
});

test("draws a long feed once the view is on screen, and says it is drawing", async () => {
  const many = [...Array(PAGE + 5).keys()].map((at) =>
    anItem(`row-${String(at)}`),
  );
  pool((request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, { values: many, next: "/v1/feed?after=past" })
      : json(200, { values: [] }),
  );
  render(Feed);
  await screen.findByText("row-0");

  cleanup();
  arriving("popstate");
  render(Feed);

  expect(screen.queryByText("row-0")).toBeNull();
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  expect(drawing.now).toBe(true);
  // Under a skeleton the foot would stand in view, and ask for what is past it.
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

  expect(await screen.findByText("row-0")).toBeDefined();
  expect(document.querySelector("[data-skeleton]")).toBeNull();
  expect(drawing.now).toBe(false);
  expect(screen.getByRole("button", { name: "Load more" })).toBeDefined();
});

test("walks the rows with j and k, and processes the one selected", async () => {
  pool(held(anItem("one"), anItem("two")));

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  expect(stamps(true)).toHaveLength(1);

  await fireEvent.keyDown(window, { key: "k" });
  await fireEvent.keyDown(window, { key: "p" });
  expect(quick.item).toBe("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(stamps(true)).toHaveLength(0);
});

test("j past the last row held reads the next page and steps into it", async () => {
  pool((request) => {
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    return new URL(request.url).searchParams.has("after")
      ? json(200, { values: [anItem("two")] })
      : json(200, { values: [anItem("one")], next: "/v1/feed?after=one" });
  });

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  await screen.findByText("two");

  // The step lands once the page has; `p` takes whichever row is selected.
  await vi.waitFor(async () => {
    went.to = [];
    await fireEvent.keyDown(window, { key: "p" });
    expect(quick.item).toBe("two");
  });
});

/** A second page whose answer waits until the test lets it go. */
function paged() {
  let answer: () => void = () => {};
  const gate = new Promise<void>((done) => (answer = done));

  pool(async (request) => {
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    if (!new URL(request.url).searchParams.has("after")) {
      return json(200, { values: [anItem("one")], next: "/v1/feed?after=one" });
    }
    await gate;
    return json(200, { values: [anItem("two")] });
  });

  return () => answer();
}

test("j past the last row while its next page is read steps once it lands", async () => {
  const answer = paged();

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  // Scrolling got there first.
  const reading = client.loadFeed();
  await fireEvent.keyDown(window, { key: "j" });

  answer();
  await reading;
  await screen.findByText("two");

  await vi.waitFor(async () => {
    went.to = [];
    await fireEvent.keyDown(window, { key: "p" });
    expect(quick.item).toBe("two");
  });
});

test("letting go while the next page is read does not select anything", async () => {
  const answer = paged();

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  const reading = client.loadFeed();
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "Escape" });

  answer();
  await reading;
  await screen.findByText("two");
  await tick();

  expect(stamps(true)).toHaveLength(0);
});

test("t opens the tag chooser on the selected row", async () => {
  pool(held(anItem("one")));

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "t" });

  expect(await screen.findByLabelText("Add a tag")).toBeTruthy();
});

test("reads by day on a narrow screen, as the queue does", async () => {
  viewport(390);
  const on = (day: number, hour: number) =>
    new Date(2026, 8, day, hour).toISOString();
  pool(
    held(
      anItem("later", { createdAt: on(13, 9) }),
      anItem("earlier", { createdAt: on(12, 9) }),
    ),
  );

  const { container } = render(Feed);
  await screen.findByText("earlier");

  expect(
    [...container.querySelectorAll("[data-day]")].map((day) =>
      day.getAttribute("data-day"),
    ),
  ).toEqual(["2026-09-13", "2026-09-12"]);
  expect(
    stamps(false).map((stamp) => stamp.querySelector("time")?.textContent),
  ).toEqual(["09:00", "09:00"]);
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

test("a discard of marked rows says how many are already processed before it is sent", async () => {
  pool(
    held(
      anItem("fresh"),
      anItem("filed", {
        routing: {
          records: 1,
          pending: 0,
          to: [{ kind: "destination", destination: "vault" }],
          templates: [],
        },
      }),
    ),
  );

  render(Headed);
  await screen.findByText("fresh");
  for (const said of ["fresh", "filed"]) {
    const row = screen.getByText(said).closest("[data-row]") as HTMLElement;
    await fireEvent.click(
      within(row).getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ }),
      { metaKey: true },
    );
  }

  const head = document.querySelector("[data-head]") as HTMLElement;
  await fireEvent.click(within(head).getByRole("button", { name: "Discard" }));

  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Discard 2 items?")).toBeDefined();
  expect(within(dialog).getByText("1 already processed.")).toBeDefined();
});

test("undiscard is offered only where something marked is discarded, and discard only where something is not", async () => {
  pool(
    held(
      anItem("kept"),
      anItem("gone", { archived: { archivedAt: "2026-08-17T10:00:00.000Z" } }),
    ),
  );

  render(Headed);
  await screen.findByText("kept");
  const stamp = (said: string) =>
    within(
      screen.getByText(said).closest("[data-row]") as HTMLElement,
    ).getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ });
  const head = () => document.querySelector("[data-head]") as HTMLElement;
  const offers = (name: string) =>
    within(head()).queryByRole("button", { name }) !== null;

  await fireEvent.click(stamp("gone"), { metaKey: true });
  expect([offers("Discard"), offers("Undiscard")]).toEqual([false, true]);

  await fireEvent.click(stamp("kept"), { metaKey: true });
  expect([offers("Discard"), offers("Undiscard")]).toEqual([true, true]);

  await fireEvent.click(stamp("gone"), { metaKey: true });
  expect([offers("Discard"), offers("Undiscard")]).toEqual([true, false]);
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
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });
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

test("when wide a feed row with no words to copy still holds the column Copy stands in", async () => {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });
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
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });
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

test("a feed whose first read has not set out draws its skeleton, and asks for no next page", async () => {
  pool(held(anItem("one")));
  vi.spyOn(client, "enter").mockReturnValue(new Promise(() => undefined));
  const more = vi.spyOn(client, "loadFeed");
  onTestFinished(() => {
    vi.restoreAllMocks();
  });

  render(Feed);
  await vi.waitFor(() => {
    expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  });
  await new Promise((settle) => setTimeout(settle, 50));

  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  expect(more).not.toHaveBeenCalled();
});
