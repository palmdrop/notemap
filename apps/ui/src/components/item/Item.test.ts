import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import { commandOf } from "$lib/command/stack.svelte";
import { choicesOf, picking, taking } from "$testing/command";
import { tick } from "svelte";
import { afterEach, expect, test, vi } from "vitest";

import type { Item as Held } from "@notemap/client";
import { anItem, json, read, routeOf } from "@notemap/client/testing";

import Queue from "$components/queue/Queue.svelte";
import { asked, client, pool } from "$testing/pool";
import { markInPlace, markInSheet } from "$testing/manual";
import { keyboard, viewport } from "$testing/dom";
import { firings } from "$lib/routing/firings.svelte";
import { notices } from "$lib/status/notices.svelte";
import { quick } from "$lib/routing/quicking.svelte";
import { editOnOpen } from "$lib/item/edit-on-open.svelte";
import { framed } from "$lib/frame/framed.svelte";
import { arriving } from "$lib/list/arrival";
import { remember } from "$lib/list/order";
import { address } from "$testing/address.svelte";
import {
  NO_ITEM_OFFLINE,
  NO_RECORDS_OFFLINE,
  SAVED_AS_REVISION,
} from "$lib/status/said";
import Item from "./Item.svelte";

keyboard();

/** Leaving the surface needs a router, and there is none outside the app. */
const went = vi.hoisted(() => ({ to: [] as string[] }));
vi.mock("$app/navigation", async () => {
  const router = await import("$testing/router");
  return {
    ...router,
    goto: (url: string, options?: { state?: App.PageState }) => {
      went.to.push(url);
      return router.goto(url, options);
    },
  };
});
vi.mock("$app/state", () => import("$testing/address.svelte"));

/** Both act when taken, from the item's own actions: no second step and no commit. */
async function manual() {
  await fireEvent.click(screen.getByRole("button", { name: "Manual" }));
  await markInPlace();
}

async function discard() {
  await fireEvent.click(screen.getByRole("button", { name: "Discard" }));
}

afterEach(() => {
  vi.restoreAllMocks();
  editOnOpen.forget();
  quick.close();
  notices.clear();
  went.to = [];
  address.state = {};
});

/** The words a capture holds, kept apart from the id it is reached by. */
function saying(id: string, text: string, more: object = {}): Held {
  return anItem(id, {
    payload: { type: "text", content: { text }, metadata: {}, assets: [] },
    ...more,
  });
}

/** The pool holds one item and no surface has drawn it: a deep link, exactly. */
function holding(item: Held) {
  return (request: Request) =>
    routeOf(request) === `GET /v1/items/${item.id}`
      ? json(200, item)
      : json(200, { values: [] });
}

test("draws an item the cache has never held, reaching the pool for it", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });

  expect(await screen.findByText("what the link names")).toBeDefined();
  expect(asked()).toContain("GET /v1/items/linked");
});

test("draws the item and not its bookkeeping", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  // An id and a channel are notemap's business, and a person reading one item
  // is not doing notemap's business.
  expect(screen.queryByText("linked")).toBeNull();
  expect(screen.queryByText("id")).toBeNull();
  expect(screen.queryByText("source")).toBeNull();
});

test("says there is no such item plainly, and not as a failure", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/items/gone"
      ? json(404, { error: { code: "no-such-item" } })
      : json(200, { values: [] }),
  );

  render(Item, { id: "gone" });

  expect(await screen.findByText(/No such item/)).toBeDefined();
  expect(screen.getByText("gone")).toBeDefined();
  expect(screen.queryByRole("status")).toBeNull();
});

test("marks an item it drew from its own cache", async () => {
  const transport = pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [saying("held", "read before the pool went")] })
      : json(200, { values: [] }),
  );

  // What a surface read earlier is what a link followed offline can still draw.
  await client.loadQueue();
  transport.unreachable(true);

  render(Item, { id: "held" });

  // The held copy draws at once; the mark waits on the read that failed.
  expect(await screen.findByText("read before the pool went")).toBeDefined();
  expect(await screen.findByText("from cache")).toBeDefined();
});

test("with the pool out of reach Manual is drawn unavailable, saying why, and Discard stays live", async () => {
  viewport(1280);
  const transport = pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [saying("held", "read before the pool went")] })
      : json(200, { values: [] }),
  );
  await client.loadQueue();
  transport.unreachable(true);

  render(Item, { id: "held" });
  await screen.findByText("from cache");

  const manual = screen.getByRole("button", { name: "Manual" });
  await vi.waitFor(() => {
    expect(manual.getAttribute("aria-disabled")).toBe("true");
  });
  expect(manual.classList.contains("opacity-40")).toBe(true);
  expect(manual.title).toBe("pool out of reach");

  const discard = screen.getByRole("button", { name: "Discard" });
  expect(discard.getAttribute("aria-disabled")).toBeNull();
  expect(discard.classList.contains("opacity-40")).toBe(false);

  await manual.click();
  expect(asked()).not.toContain("POST /v1/items/held/mark-processed");
});

test("says what is missing where nothing is held and the pool is out of reach", async () => {
  const transport = pool(() => json(200, { values: [] }));
  transport.unreachable(true);

  render(Item, { id: "never" });

  expect(await screen.findByText(NO_ITEM_OFFLINE)).toBeDefined();
  expect(screen.queryByText(/No such item/)).toBeNull();
});

/** Where the person had scrolled to and come to rest, as the browser would report it. */
async function scrolledTo(at: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: at });
  await fireEvent.scroll(window);
  return fireEvent(window, new Event("scrollend"));
}

test("costs the queue neither its order nor its place", async () => {
  remember("queue", "newest-first");
  const transport = pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [saying("held", "still in the queue")] })
      : json(200, { values: [] }),
  );

  render(Queue);
  await screen.findByText("still in the queue");
  await scrolledTo(240);
  cleanup();

  // An item view is scrolled like anything else, and none of that is the
  // queue's place: it is not a register and remembers nothing of its own.
  render(Item, { id: "held" });
  await screen.findByText("still in the queue");
  await scrolledTo(900);
  cleanup();

  arriving("popstate");
  render(Queue);
  await screen.findByText("still in the queue");

  await vi.waitFor(() => {
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 240 });
  });
  expect(read(client.queue).order).toBe("newest-first");
  // Arriving reads the queue again, membership being the one thing a visit
  // elsewhere can cost it — and reads it from the end the reader chose.
  expect(
    transport.sent
      .filter((request) => routeOf(request) === "GET /v1/queue")
      .map((request) => new URL(request.url).searchParams.get("order")),
  ).toEqual(["newest-first", "newest-first"]);
});

const ROUTED = {
  routing: {
    records: 1,
    pending: 0,
    to: [{ kind: "destination" as const, destination: "vault" }],
    templates: [],
  },
};

const RECORD = {
  id: "rec",
  item: "routed",
  target: {
    kind: "destination",
    destination: "vault",
    capability: "create-note",
    arguments: { directory: "drafts" },
  },
  state: "delivered",
  at: "2026-08-19T22:14:00.000Z",
};

function routed(records: readonly unknown[]) {
  return (request: Request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(200, anItem("routed", ROUTED));
      case "GET /v1/items/routed/routing":
        return json(200, { values: records });
      default:
        return json(200, { values: [] });
    }
  };
}

/**
 * A row is the shortest reading of where a capture went, so it is the last
 * place an id nobody can read belongs. Asked once and kept.
 */
test("names the channel a row's routing line went to", async () => {
  const CHANNEL_RECORD = {
    ...RECORD,
    target: {
      kind: "destination",
      destination: "vault",
      capability: "publish",
      arguments: { channel: "12345" },
    },
  };

  pool((request) => {
    const route = routeOf(request);
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [
          {
            name: "publish",
            accepts: ["text"],
            argumentsSchema: {
              type: "object",
              properties: {
                channel: {
                  type: "string",
                  "x-notemap-candidates": true,
                  "x-notemap-offered-only": true,
                },
              },
            },
          },
        ],
      });
    }
    if (route.endsWith("/candidates")) {
      return json(200, {
        kind: "answered",
        entries: [{ label: "Reading", value: "reading", durable: "12345" }],
        truncated: false,
      });
    }
    return routed([CHANNEL_RECORD])(request);
  });

  render(Item, { id: "routed" });

  expect(await screen.findByText("Reading")).toBeDefined();
  expect(screen.queryByText(/12345/)).toBeNull();
});

/** The capture's box, then each record as a row: its stamp is the way into it. */
test("draws each record as a row of a box above the words, each the way into it", async () => {
  pool(routed([RECORD, { ...RECORD, id: "rec-2", pointer: "drafts/two.md" }]));

  const { container } = render(Item, { id: "routed" });

  const box = await screen.findByRole("list", { name: "Routing records" });
  expect(container.querySelector("[data-foot]")).toBeNull();
  expect(container.querySelector("[data-heading]")).toBeNull();

  const ways = [...box.querySelectorAll("a")].map((way) =>
    way.getAttribute("href"),
  );
  expect(ways).toEqual([
    "/items/routed/records/rec",
    "/items/routed/records/rec-2",
  ]);
});
test("says the records are out of reach while the item still draws", async () => {
  const transport = pool(routed([RECORD]));
  await client.item("routed");
  transport.unreachable(true);

  render(Item, { id: "routed" });

  // Two answers about freshness on one surface: the item is the client's own
  // copy, and nothing caches a record at all.
  expect(await screen.findByText("from cache")).toBeDefined();
  expect(screen.getByText(NO_RECORDS_OFFLINE)).toBeDefined();
  expect(screen.queryByText("drafts")).toBeNull();
  expect(commandOf("take-back")?.refusal).toBe("pool out of reach");
});

test("says the pool is out of reach once, and not in the client's own words", async () => {
  const transport = pool(routed([RECORD]));
  await client.item("routed");
  transport.unreachable(true);

  const { container } = render(Item, { id: "routed" });
  await screen.findByText(NO_RECORDS_OFFLINE);

  // The rail's sentence is the whole of what this surface has to say about it.
  // A raw client error beside the actions says the same thing twice, in words
  // chosen for a developer, from the slot an action reports through.
  expect(container.querySelectorAll('[role="status"]')).toHaveLength(0);
});

test("drops a record when the address moves to another item", async () => {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(200, anItem("routed", ROUTED));
      case "GET /v1/items/routed/routing":
        return json(200, { values: [RECORD] });
      case "GET /v1/items/plain":
        return json(200, saying("plain", "nothing was routed"));
      default:
        return json(200, { values: [] });
    }
  });

  const { rerender } = render(Item, { id: "routed" });
  await screen.findByText("drafts");

  await rerender({ id: "plain" });
  await screen.findByText("nothing was routed");

  // One item's records under another item's stamp: the surface is reused
  // across a change of address.
  await vi.waitFor(() => {
    expect(screen.queryByText("drafts")).toBeNull();
  });
  // Nothing routed is nothing said: the absence of a line is the word.
  expect(screen.queryByText("unrouted")).toBeNull();
});

/** A summary that names the person, which is what a hand-marked item carries. */
const BY_HAND = {
  routing: {
    records: 1,
    pending: 0,
    to: [{ kind: "user" as const }],
    templates: [],
  },
};

/** What a gesture on this surface is answered with, so the pool is not the subject. */
const MARKED = {
  id: "rec-done",
  item: "one",
  at: "2026-09-04T09:00:00.000Z",
  state: "delivered",
  target: { kind: "user" },
};

function acting(item: Held) {
  return (request: Request) => {
    switch (routeOf(request)) {
      case `GET /v1/items/${item.id}`:
        return json(200, item);
      case `POST /v1/items/${item.id}/mark-processed`:
        return json(200, MARKED);
      default:
        return json(200, { values: [] });
    }
  };
}

/**
 * A quick decision says so in the corner wherever it is taken, because that is
 * where its undo lives; what this surface stays quiet about is a routing, the
 * item under the corner being its own evidence of one.
 */
test("says only what offers a way back in the corner about the item it is drawing", async () => {
  pool(acting(saying("one", "still here")));

  render(Item, { id: "one" });
  await screen.findByText("still here");

  await manual();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/mark-processed");
  });

  await discard();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });

  await vi.waitFor(() => {
    expect(notices.shown.map((notice) => notice.what).sort()).toEqual([
      "discarded",
      "manual",
    ]);
  });
  expect(notices.shown.every((notice) => notice.offer?.label === "undo")).toBe(
    true,
  );
});

test("remembers the decision it stayed quiet about, so the log does not say it", async () => {
  pool(acting(saying("one", "still here")));

  render(Item, { id: "one" });
  await screen.findByText("still here");

  await manual();

  // The pool writes this decision to its log, which the corner reads on its
  // own tempo and would otherwise report back as news.
  await vi.waitFor(() => {
    expect(notices.said("record:rec-done")).toBe(true);
  });
});

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";

/** A pool a decision can be made against: one destination, one capability. */
function deciding(held: () => unknown, records: readonly unknown[] = []) {
  return (request: Request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, held());
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: records });
    }
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [
          {
            id: VAULT,
            name: "Vault",
            kind: "filesystem",
            settings: {},
            retired: false,
          },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [{ name: "append", accepts: ["text"] }],
      });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        at: "2026-09-04T09:00:00.000Z",
        state: "delivered",
        pointer: "notes/inbox/one.md",
        target: {
          kind: "destination",
          destination: VAULT,
          capability: "append",
          arguments: {},
        },
      });
    }
    return json(200, { values: [] });
  };
}

test("process goes to the surface for it", async () => {
  pool(deciding(() => saying("one", "still here")));

  render(Item, { id: "one" });
  await screen.findByText("still here");

  await fireEvent.click(screen.getByRole("button", { name: /^Route/ }));

  expect(quick.item).toBe("one");
});

test("takes back a decision the person made by hand from its box, and reads the records again", async () => {
  let cancelled = false;
  pool((request: Request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/one":
        return json(200, saying("one", "still here", BY_HAND));
      case "GET /v1/items/one/routing":
        return json(200, { values: cancelled ? [] : [MARKED] });
      case "POST /v1/routing/rec-done/cancel":
        cancelled = true;
        return json(204, undefined);
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "one" });
  expect(await screen.findByText("Manual: processed by hand")).toBeDefined();
  await fireEvent.click(await screen.findByRole("button", { name: "Undo" }));

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/rec-done/cancel");
  });
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
});
test("reads nothing a record sent: what it wrote is on the record's own page", async () => {
  const kept = {
    ...RECORD,
    output: { content: { blob: "abc", mediaType: "text/markdown" } },
  };
  pool(routed([kept, { ...kept, id: "rec-2" }]));

  render(Item, { id: "routed" });
  await screen.findByRole("list", { name: "Routing records" });

  expect(asked()).not.toContain("GET /v1/routing/rec/output");
});
const WITHDRAWN = { withdrawnAt: "2026-08-20T09:00:00.000Z" };

test("leaves out a record read withdrawn", async () => {
  pool(
    routed([
      RECORD,
      { ...RECORD, id: "rec-2", pointer: "drafts/two.md", ...WITHDRAWN },
    ]),
  );

  render(Item, { id: "routed" });
  await screen.findByText("drafts");

  expect(screen.queryByText("drafts/two.md")).toBeNull();
  expect(screen.queryByText("withdrawn")).toBeNull();
});

test("reads nothing for an item whose every record was withdrawn", async () => {
  pool(holding(saying("left", "back in the queue")));

  render(Item, { id: "left" });
  await screen.findByText("back in the queue");

  expect(asked()).not.toContain("GET /v1/items/left/routing");
});

test("keeps drawing a record withdrawn while here, saying so, though the item reads unrouted", async () => {
  let withdrawn = false;
  pool((request: Request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(200, anItem("routed", withdrawn ? {} : ROUTED));
      case "GET /v1/items/routed/routing":
        return json(200, {
          values: [withdrawn ? { ...RECORD, ...WITHDRAWN } : RECORD],
        });
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "routed" });
  await screen.findByRole("list", { name: "Routing records" });

  withdrawn = true;
  await client.item("routed");

  expect(await screen.findByText("withdrawn")).toBeDefined();
});
/** A delivery is the pool's; only what the person did by hand is theirs to undo. */
test("offers no undo on a record the pool delivered", async () => {
  pool(routed([RECORD]));

  render(Item, { id: "routed" });
  await screen.findByText("drafts");

  expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  expect(screen.queryByRole("button", { name: "cancel" })).toBeNull();
});

/**
 * One subject and no selection, so the page publishes the item's own commands
 * and every control it draws has the key its button does — the `+` included.
 */
test("takes the item's own commands from the keyboard, the tag chooser with them", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  await fireEvent.keyDown(window, { key: "t" });
  expect(await screen.findByLabelText("Add a tag")).toBeTruthy();

  await fireEvent.keyDown(window, { key: "r" });
  expect(quick.item).toBe("linked");
});

test("arrives editing where a double tap asked for it, and asks nothing of the next arrival", async () => {
  pool(holding(saying("one", "the words")));
  editOnOpen.ask("one");

  const { unmount } = render(Item, { id: "one" });
  expect(await screen.findByLabelText("What it says")).toBeDefined();
  expect(editOnOpen.id).toBeUndefined();
  unmount();

  render(Item, { id: "one" });
  await screen.findByText("the words");
  expect(screen.queryByLabelText("What it says")).toBeNull();
});

test("an ask for an item that never arrived is forgotten as the page is left", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/items/gone"
      ? json(404, { error: { code: "no-such-item" } })
      : json(200, { values: [] }),
  );
  editOnOpen.ask("gone");

  const { unmount } = render(Item, { id: "gone" });
  await screen.findByText(/No such item/);
  expect(editOnOpen.id).toBe("gone");
  unmount();

  expect(editOnOpen.id).toBeUndefined();
});

/** The first tap of a double has already brought the item here. */
test("opens editing when the ask comes after it arrived", async () => {
  pool(holding(saying("one", "the words")));

  render(Item, { id: "one" });
  await screen.findByText("the words");
  editOnOpen.ask("one");

  expect(await screen.findByLabelText("What it says")).toBeDefined();
});

test("a double click on the words edits only on a phone", async () => {
  pool(holding(saying("one", "the words")));

  render(Item, { id: "one" });
  await fireEvent.dblClick(await screen.findByText("the words"));
  await tick();
  expect(screen.queryByLabelText("What it says")).toBeNull();

  viewport(390);
  try {
    await fireEvent.dblClick(screen.getByText("the words"));
    expect(await screen.findByLabelText("What it says")).toBeDefined();
  } finally {
    viewport(1024);
  }
});

/** Each with the focus on a control first, which is what a tap leaves. */
test.each([
  [
    "a double tap on the words",
    async () => {
      const words = await screen.findByText("the words");
      await fireEvent.pointerDown(words);
      await fireEvent.dblClick(words);
    },
  ],
  [
    "the way in from a row",
    async () => {
      await screen.findByText("the words");
      await fireEvent.pointerDown(document.body);
      editOnOpen.ask("one");
    },
  ],
])("on a phone %s opens the edit with the caret in it", async (_, open) => {
  viewport(390);
  try {
    pool(holding(saying("one", "the words")));
    render(Item, { id: "one" });
    (await screen.findByRole("button", { name: "Add a tag" })).focus();

    await open();

    expect(document.activeElement).toBe(
      await screen.findByLabelText("What it says"),
    );
  } finally {
    viewport(1024);
  }
});

test("on a phone an edit frames the page, the field filling it and the tags under it", async () => {
  viewport(390);
  try {
    pool(holding(saying("one", "the words")));
    render(Item, { id: "one" });
    await screen.findByText("the words");
    expect(framed.current).toBe(false);

    await fireEvent.keyDown(window, { key: "e" });
    const field = await screen.findByLabelText("What it says");
    expect(framed.current).toBe(true);
    expect(field.className).toContain("flex-1");
    expect(screen.getByRole("button", { name: "Add a tag" })).toBeDefined();
    // The bar is the frame's foot, in its flow, rather than docked over a spacer.
    const bar = document.querySelector('[data-bar="foot"]')!;
    expect(bar.closest(".fixed")).toBeNull();

    await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await vi.waitFor(() => expect(framed.current).toBe(false));
  } finally {
    viewport(1024);
  }
});

test("when wide an edit frames nothing, the field as tall as its words", async () => {
  pool(holding(saying("one", "the words")));
  render(Item, { id: "one" });
  await screen.findByText("the words");

  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  expect(framed.current).toBe(false);
  expect(field.className).not.toContain("flex-1");
});

/** An edit offers the item's tags and nothing that decides it, until it is closed. */
test("while the item is edited only its tags are reached", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  expect(screen.queryByRole("button", { name: /^Route/ })).toBeNull();
  expect(screen.getByRole("button", { name: "Save" })).toBeDefined();

  field.blur();
  await fireEvent.keyDown(window, { key: "r" });
  expect(went.to).toEqual([]);
  await fireEvent.keyDown(window, { key: "t" });
  expect(await screen.findByLabelText("Add a tag")).toBeTruthy();
  (document.activeElement as HTMLElement).blur();

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "r" });
  expect(quick.item).toBe("linked");
});

/** The same order as on a row: the field, then the editable shape, and no more. */
test("esc leaves the editable shape the item page draws", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");

  field.focus();
  await fireEvent.keyDown(field, { key: "Escape" });
  expect(document.activeElement).not.toBe(field);
  expect(screen.queryByLabelText("What it says")).not.toBeNull();

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByLabelText("What it says")).toBeNull();

  // The page itself takes no third `esc`: going back is the header's `back`,
  // which the layout draws and this test does not.
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(went.to).toEqual([]);
});

test("stands a skeleton where the item will be, before the pool has said anything", async () => {
  let answer!: (response: Response) => void;
  pool((request) =>
    routeOf(request) === "GET /v1/items/linked"
      ? new Promise<Response>((resolve) => (answer = resolve))
      : json(200, { values: [] }),
  );

  const { container } = render(Item, { id: "linked" });
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/items/linked");
  });
  expect(container.querySelector("[data-skeleton='item']")).not.toBeNull();

  answer(json(200, saying("linked", "what the link names")));
  expect(await screen.findByText("what the link names")).toBeDefined();
  expect(container.querySelector("[data-asking]")).toBeNull();
});

test("stands the asking mark under the box while the records are read", async () => {
  let answer!: (response: Response) => void;
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(200, anItem("routed", ROUTED));
      case "GET /v1/items/routed/routing":
        return new Promise<Response>((resolve) => (answer = resolve));
      default:
        return json(200, { values: [] });
    }
  });

  const { container } = render(Item, { id: "routed" });
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/items/routed/routing");
  });
  expect(container.querySelector("[data-asking]")).not.toBeNull();

  answer(json(200, { values: [RECORD] }));
  await screen.findByRole("list", { name: "Routing records" });
  expect(container.querySelector("[data-asking]")).toBeNull();
});

test("draws the capture with its actions in a bar of their own", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  expect(
    screen
      .getByRole("button", { name: "Discard" })
      .closest("[role=toolbar]")
      ?.getAttribute("aria-label"),
  ).toBe("Item");
});
test("draws the words without a time column, and the tags after them, each with its ×", async () => {
  viewport(390);
  const at = new Date(2026, 7, 19, 9, 30).toISOString();
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(
          200,
          anItem("routed", {
            ...ROUTED,
            createdAt: at,
            tags: [{ name: "design", by: { kind: "person" }, addedAt: at }],
          }),
        );
      case "GET /v1/items/routed/routing":
        return json(200, { values: [RECORD] });
      default:
        return json(200, { values: [] });
    }
  });

  const { container } = render(Item, { id: "routed" });
  await screen.findByRole("list", { name: "Routing records" });

  expect(container.querySelector("[data-rail]")).toBeNull();
  expect(screen.queryByText("09:30")).toBeNull();
  const remove = screen.getByRole("button", { name: "remove design" });
  expect(
    screen.getByText("routed").compareDocumentPosition(remove) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});
test("draws its tags above its first record line, as a row does", async () => {
  const at = new Date(2026, 7, 19, 9, 30).toISOString();
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/routed":
        return json(
          200,
          anItem("routed", {
            ...ROUTED,
            tags: [{ name: "design", by: { kind: "person" }, addedAt: at }],
          }),
        );
      case "GET /v1/items/routed/routing":
        return json(200, { values: [RECORD] });
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "routed" });
  const box = await screen.findByRole("list", { name: "Routing records" });

  const tag = screen.getByRole("button", { name: "remove design" });
  expect(
    tag.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

/** A pool that unfurls, holding one capture that names a link, on the queue and on its own. */
async function linking() {
  const linked = saying("linked", "read https://a.example/post");
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/settings":
        return json(200, { values: [{ name: "unfurl", value: true }] });
      case "GET /v1/unfurl":
        return json(200, {
          url: "https://a.example/post",
          reached: true,
          title: "A post",
        });
      case "GET /v1/queue":
        return json(200, { values: [linked] });
      default:
        return holding(linked)(request);
    }
  });
  await client.settings.load();
}

test("its link preview is a link, opening the page apart from the app", async () => {
  await linking();

  render(Item, { id: "linked" });

  const preview = (await screen.findByText("A post")).closest("a");
  expect(preview?.getAttribute("href")).toBe("https://a.example/post");
  expect(preview?.getAttribute("target")).toBe("_blank");
  expect(preview?.getAttribute("rel")).toBe("noreferrer");
});

test("a double tap on its link preview is the link's, and edits nothing", async () => {
  viewport(390);
  await linking();

  render(Item, { id: "linked" });
  const preview = await screen.findByText("A post");
  await fireEvent.dblClick(preview);

  expect(screen.queryByRole("textbox")).toBeNull();
  viewport(1024);
});

test("a row's link preview is not a link", async () => {
  await linking();

  render(Queue);

  expect((await screen.findByText("A post")).closest("a")).toBeNull();
});

test("a routed item offers Route again, and a discarded one says so with Undiscard", async () => {
  pool(routed([RECORD]));
  const first = render(Item, { id: "routed" });
  expect(
    await screen.findByRole("button", { name: "Route again" }),
  ).toBeDefined();
  first.unmount();

  pool(
    holding(
      saying("gone", "thrown out", {
        archived: { at: "2026-08-20T10:00:00.000Z", by: { kind: "person" } },
      }),
    ),
  );
  render(Item, { id: "gone" });
  expect(await screen.findByText("Discarded")).toBeDefined();
  expect(screen.getByRole("button", { name: "Undiscard" })).toBeDefined();
  expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
});

/** The feed's items are sealed: editing one says what saving it does. */
test("editing a routed item says that saving makes a revision", async () => {
  pool(holding(saying("routed", "what was filed", ROUTED)));

  render(Item, { id: "routed" });
  await screen.findByText("what was filed");

  await fireEvent.keyDown(window, { key: "e" });
  await screen.findByLabelText("What it says");
  expect(screen.getByText(/saving makes a revision/)).toBeDefined();
});

test("editing an unrouted item says nothing of revisions", async () => {
  pool(holding(saying("linked", "what the link names")));

  render(Item, { id: "linked" });
  await screen.findByText("what the link names");

  await fireEvent.keyDown(window, { key: "e" });
  await screen.findByLabelText("What it says");
  expect(screen.queryByText(/saving makes a revision/)).toBeNull();
});

test("Manual moves on to the next item in the queue, whose bar says what was done with Undo", async () => {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/queue":
        return json(200, {
          values: [saying("one", "first"), saying("two", "second")],
        });
      case "GET /v1/items/one":
        return json(200, saying("one", "first"));
      case "POST /v1/items/one/mark-processed":
        return json(200, { ...MARKED, item: "one" });
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "one" });
  await screen.findByText("first");
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/queue");
  });
  await manual();

  await vi.waitFor(() => {
    expect(went.to).toEqual(["/items/two"]);
  });
  expect(await screen.findByRole("button", { name: "Undo" })).toBeDefined();
  expect(screen.getByText(/first/, { selector: "b" })).toBeDefined();
});

function queuedTwo() {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/queue":
        return json(200, {
          values: [saying("one", "first"), saying("two", "second")],
        });
      case "GET /v1/items/one":
        return json(200, saying("one", "first"));
      case "POST /v1/items/one/mark-processed":
        return json(200, { ...MARKED, item: "one" });
      default:
        return json(200, { values: [] });
    }
  });
}

test.each(["the bar's Manual", "m"])(
  "when wide, %s opens Manual's fields in place, with no sheet",
  async (how) => {
    queuedTwo();
    render(Item, { id: "one" });
    await screen.findByText("first");

    if (how === "m") await fireEvent.keyDown(window, { key: "m" });
    else {
      await fireEvent.click(screen.getByRole("button", { name: "Manual" }));
    }

    expect(await screen.findByLabelText("Where it went")).toBeDefined();
    expect(quick.item).toBeUndefined();
  },
);

test("when wide, esc in Manual's fields closes them and marks nothing", async () => {
  queuedTwo();
  render(Item, { id: "one" });
  await screen.findByText("first");
  await fireEvent.click(screen.getByRole("button", { name: "Manual" }));

  const line = await screen.findByLabelText("Where it went");
  await fireEvent.keyDown(line, { key: "Escape" });

  expect(screen.queryByLabelText("Where it went")).toBeNull();
  expect(asked()).not.toContain("POST /v1/items/one/mark-processed");
  expect(went.to).toEqual([]);
});

test("on a phone Manual opens the sheet, and moves on once marked there", async () => {
  viewport(390);
  try {
    queuedTwo();
    render(Item, { id: "one" });
    await screen.findByText("first");
    await vi.waitFor(() => {
      expect(asked()).toContain("GET /v1/queue");
    });

    await fireEvent.click(screen.getByRole("button", { name: "Manual" }));
    expect(quick.item).toBe("one");
    await markInSheet();

    await vi.waitFor(() => {
      expect(went.to).toEqual(["/items/two"]);
    });
  } finally {
    viewport(1024);
  }
});

test("Discard moves on to the next item in the queue, though it leaves the queue at once", async () => {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/queue":
        return json(200, {
          values: [saying("one", "first"), saying("two", "second")],
        });
      case "GET /v1/items/one":
        return json(200, saying("one", "first"));
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "one" });
  await screen.findByText("first");
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/queue");
  });
  await discard();

  await vi.waitFor(() => {
    expect(went.to).toEqual(["/items/two"]);
  });
  expect(await screen.findByRole("button", { name: "Undo" })).toBeDefined();
  expect(screen.getByText(/first/, { selector: "b" })).toBeDefined();
});

test("the bar says nothing of a notice about another item", async () => {
  pool(acting(saying("one", "still here")));
  render(Item, { id: "one" });
  await screen.findByText("still here");

  notices.raise({
    what: "discarded",
    about: "elsewhere",
    href: "/items/other",
    offer: { label: "undo", take: vi.fn() },
  });
  address.state = { left: "another" };
  await tick();

  expect(screen.queryByText("elsewhere")).toBeNull();
});

test("a route in its window is said on its record's line, with Cancel, and after the words", async () => {
  const { firings } = await import("$lib/routing/firings.svelte");
  pool(routed([{ ...RECORD, state: "pending" }]));
  firings.opened({
    record: "rec",
    item: "routed",
    name: "Vault",
    until: Date.now() + 20_000,
  });

  render(Item, { id: "routed" });

  const box = await screen.findByRole("list", { name: "Routing records" });
  expect(
    within(box).getByRole("button", { name: "Cancel routing Vault" }),
  ).toBeDefined();
  expect(within(box).getByText(/^\d+s$/)).toBeDefined();
  expect(screen.queryByText(/Routing by/)).toBeNull();
  firings.closed("rec");
});

test("two routes in their windows whose records are not read yet are both said, each with Cancel", async () => {
  const { firings } = await import("$lib/routing/firings.svelte");
  pool(routed([]));
  const until = Date.now() + 20_000;
  firings.opened({ record: "r1", item: "routed", name: "Vault", until });
  firings.opened({ record: "r2", item: "routed", name: "Wiki", until });

  render(Item, { id: "routed" });

  for (const name of ["Vault", "Wiki"]) {
    expect(
      await screen.findByRole("button", { name: `Cancel routing ${name}` }),
    ).toBeDefined();
  }
});

/** The pool's answer to an edit of `one`, and every read the page makes. */
function editing(answer: "amended" | "revised", text = "rewritten") {
  const routed = {
    routing: {
      records: 1,
      pending: 1,
      to: [{ kind: "destination" as const, destination: "vault" }],
      templates: [],
    },
  };
  return (request: Request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/one":
        return json(200, saying("one", "as captured", routed));
      case "POST /v1/items/one/edit":
        return answer === "amended"
          ? json(200, {
              kind: "amended",
              item: saying("one", text, routed),
            })
          : json(200, {
              kind: "revised",
              revisionOf: "one",
              revision: saying("two", text, { revisionOf: "one" }),
            });
      default:
        return json(200, { values: [] });
    }
  };
}

async function rewrite(text = "rewritten") {
  await screen.findByText("as captured");
  await fireEvent.keyDown(window, { key: "e" });
  await fireEvent.input(await screen.findByLabelText("What it says"), {
    target: { value: text },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Save" }));
}

test("a save the pool makes a revision of moves the page to the revision, saying so", async () => {
  pool(editing("revised"));
  render(Item, { id: "one" });

  await rewrite();

  await vi.waitFor(() => expect(went.to).toContain("/items/two"));
  expect(notices.latest?.what).toMatch(/saved as a revision/i);
});

test("a save the pool amends keeps the page where it is, amended", async () => {
  pool(editing("amended"));
  render(Item, { id: "one" });

  await rewrite();

  expect(await screen.findByText("rewritten")).toBeDefined();
  await client.drain();
  expect(went.to).toEqual([]);
  expect(screen.getByText("rewritten")).toBeDefined();
});

test("a save queued while out of reach follows to its revision once answered, if the page is still on the item", async () => {
  const transport = pool(editing("revised"));
  render(Item, { id: "one" });
  await screen.findByText("as captured");

  transport.unreachable(true);
  await rewrite();
  expect(await screen.findByText("rewritten")).toBeDefined();
  expect(went.to).toEqual([]);

  transport.unreachable(false);
  await client.drain();
  await vi.waitFor(() => expect(went.to).toContain("/items/two"));
});

test("a save queued while out of reach does not move a person who has gone elsewhere, even back again", async () => {
  const transport = pool(editing("revised"));
  const { rerender } = render(Item, { id: "one" });
  await screen.findByText("as captured");

  transport.unreachable(true);
  await rewrite();
  expect(await screen.findByText("rewritten")).toBeDefined();
  await rerender({ id: "other" });
  await screen.findByText(NO_ITEM_OFFLINE);
  await rerender({ id: "one" });
  await screen.findByText("rewritten");

  transport.unreachable(false);
  await client.drain();
  expect(read(client.held("two"))).toBeDefined();
  await tick();
  expect(went.to).not.toContain("/items/two");
});

/** The pool's answer landing while the save is still being handed to the outbox. */
function answeredAtOnce(): void {
  const edit = client.edit.bind(client);
  vi.spyOn(client, "edit").mockImplementation(async (...args) => {
    await edit(...args);
    await client.drain();
  });
}

test("a save the pool revises before the page hears it was sent still follows", async () => {
  pool(editing("revised"));
  answeredAtOnce();
  render(Item, { id: "one" });

  await rewrite();

  await vi.waitFor(() => expect(went.to).toContain("/items/two"));
});

test("a save the pool amended does not follow a revision made later elsewhere", async () => {
  let elsewhere = false;
  pool((request) =>
    elsewhere && routeOf(request) === "GET /v1/items/one"
      ? json(200, saying("one", "rewritten", { revisedInto: ["three"] }))
      : editing("amended")(request),
  );
  answeredAtOnce();
  render(Item, { id: "one" });
  await rewrite();
  await vi.waitFor(() =>
    expect(screen.queryByLabelText("What it says")).toBeNull(),
  );
  await client.drain();
  await tick();

  elsewhere = true;
  await client.item("one");
  await vi.waitFor(() =>
    expect(read(client.held("one"))?.revisedInto).toEqual(["three"]),
  );
  await tick();
  expect(went.to).toEqual([]);
});

test("an edit on an item whose route's window was never told is not drawn sealed", async () => {
  try {
    pool(editing("revised"));
    firings.opened({ record: "r", item: "one", name: "Vault" });
    render(Item, { id: "one" });
    await screen.findByText("as captured");
    await fireEvent.keyDown(window, { key: "e" });
    await screen.findByLabelText("What it says");

    expect(screen.queryByText(/saving makes a revision/)).toBeNull();
  } finally {
    firings.clear();
  }
});

test("an edit opened inside a route's window says it is sealed the moment the window closes", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    pool(editing("revised"));
    firings.opened({
      record: "r",
      item: "one",
      name: "Vault",
      until: Date.now() + 5_000,
    });
    render(Item, { id: "one" });
    await screen.findByText("as captured");
    await fireEvent.keyDown(window, { key: "e" });
    await screen.findByLabelText("What it says");
    expect(screen.queryByText(/saving makes a revision/)).toBeNull();

    await vi.advanceTimersByTimeAsync(5_000);
    expect(await screen.findByText(/saving makes a revision/)).toBeDefined();
  } finally {
    firings.clear();
    vi.useRealTimers();
  }
});

test("the revision an edit just made says so over its bar, while the line still does", async () => {
  pool(holding(saying("two", "rewritten", { revisionOf: "one" })));
  notices.raise({ what: SAVED_AS_REVISION, href: "/items/two" });

  render(Item, { id: "two" });

  expect(await screen.findByText(SAVED_AS_REVISION)).toBeDefined();
  notices.raise({ what: "something else happened" });
  await vi.waitFor(() =>
    expect(screen.queryByText(SAVED_AS_REVISION)).toBeNull(),
  );
});

test("a standing manual mark is taken back by command, about the item", async () => {
  pool((request: Request) => {
    switch (routeOf(request)) {
      case "GET /v1/items/one":
        return json(200, saying("one", "still here", BY_HAND));
      case "GET /v1/items/one/routing":
        return json(200, { values: [MARKED] });
      case "POST /v1/routing/rec-done/cancel":
        return json(204, undefined);
      default:
        return json(200, { values: [] });
    }
  });

  render(Item, { id: "one" });
  await screen.findByText("Manual: processed by hand");
  await taking("undo-mark");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/rec-done/cancel");
  });
});

test("each of an item's records is taken back by command the way it allows, and Withdraw asks", async () => {
  let withdrawnAt: string | undefined;
  const others = [
    { ...RECORD, id: "flying", state: "pending" },
    { ...MARKED, item: "routed", target: { kind: "user", note: "on paper" } },
  ];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [{ id: "vault", name: "Vault", kind: "fs" }],
      });
    }
    if (route === "POST /v1/routing/rec/withdraw") {
      withdrawnAt = "2026-08-20T10:00:00.000Z";
      return json(200, { ...RECORD, withdrawnAt });
    }
    if (route === "POST /v1/routing/rec/reinstate") {
      withdrawnAt = undefined;
      return json(200, RECORD);
    }
    return routed([
      { ...RECORD, ...(withdrawnAt === undefined ? {} : { withdrawnAt }) },
      ...others,
    ])(request);
  });
  await client.destinations.load();
  render(Item, { id: "routed" });

  const offered = () => choicesOf("take-back").map((one) => one.label);
  await vi.waitFor(() =>
    expect(offered()).toEqual([
      "Withdraw Vault",
      "Cancel Vault",
      "Undo Manual",
    ]),
  );
  expect(commandOf("take-back")?.on).toMatchObject({
    kind: "capture",
    item: { id: "routed" },
  });
  expect(choicesOf("take-back").map((one) => one.said)).toEqual([
    "drafts",
    "drafts",
    "on paper",
  ]);

  await picking("take-back", "Withdraw Vault");
  expect(await screen.findByText("Withdraw this record?")).toBeDefined();
  await fireEvent.click(screen.getByRole("button", { name: "Keep" }));
  expect(asked()).not.toContain("POST /v1/routing/rec/withdraw");

  await picking("take-back", "Withdraw Vault");
  await fireEvent.click(
    await screen.findByRole("button", { name: "Withdraw" }),
  );
  await picking("take-back", "Reinstate Vault");
  await vi.waitFor(() => expect(offered()).toContain("Withdraw Vault"));

  await picking("take-back", "Cancel Vault");
  expect(asked()).toContain("POST /v1/routing/flying/cancel");
  await picking("take-back", "Undo Manual");
  await vi.waitFor(() =>
    expect(asked()).toContain("POST /v1/routing/rec-done/cancel"),
  );
});

test("an item with no record has none to take back", async () => {
  pool(holding(saying("one", "still here")));
  render(Item, { id: "one" });
  await screen.findByText("still here");
  expect(commandOf("discard")).toBeDefined();
  expect(choicesOf("take-back")).toEqual([]);
});

test("an item never routed has none to take back out of reach either", async () => {
  const transport = pool(holding(saying("one", "still here")));
  await client.item("one");
  transport.unreachable(true);
  render(Item, { id: "one" });
  await screen.findByText("from cache");
  expect(commandOf("take-back")?.refusal).toBeUndefined();
});
