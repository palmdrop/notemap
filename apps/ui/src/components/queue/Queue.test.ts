import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import {
  afterEach,
  beforeEach,
  expect,
  onTestFinished,
  test,
  vi,
} from "vitest";
import { tick } from "svelte";

import { anItem, json, read, routeOf } from "@notemap/client/testing";

import { asked, client, pool, sent } from "$testing/pool";
import { markInPlace } from "$testing/manual";
import { notices } from "$lib/status/notices.svelte";
import { quick } from "$lib/routing/quicking.svelte";
import { NO_MORE_OFFLINE } from "$lib/status/said";
import { choicesOf, picking } from "$testing/command";
import { clipboard, drag, keyboard, online, viewport } from "$testing/dom";
import { SLOP } from "$lib/input/swipe";
import { remember as rememberView } from "$lib/list/view";
import { arriving } from "$lib/list/arrival";
import { firings } from "$lib/routing/firings.svelte";
import { routeHere, tagged } from "$lib/routing/firing";
import type { CommandId } from "$lib/command/catalogue";
import { commandOf } from "$lib/command/stack.svelte";
import { handedness } from "$lib/frame/handedness.svelte";
import { editOnOpen } from "$lib/item/edit-on-open.svelte";
import { DOUBLE_TAP, forgetSecondTap } from "$lib/input/pick";
import Queue from "./Queue.svelte";
import Listed from "./Queue.fixture.svelte";

keyboard();

/** Every slide and every leaving asked for, to tell a row that moved from one drawn still or not at all. */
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
    leave: (node: Element, params?: Parameters<typeof motion.leave>[1]) => {
      slid.calls.push({ node, still: params?.still });
      return motion.leave(node, params);
    },
  };
});

/** Whether a row holding these words slid, rather than being drawn still. */
const moved = (said: string) =>
  slid.calls.some(
    (call) => call.still === false && call.node.textContent?.includes(said),
  );

/** Leaving the surface needs a router, and there is none outside the app. */
const went = vi.hoisted(() => ({ to: [] as string[] }));

/** Shallow routing needs a router, and there is none outside the app. */
const replaced = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("$app/navigation", () => ({
  goto: (url: string) => void went.to.push(url),
  replaceState: (url: string | URL) => replaced.urls.push(String(url)),
}));

const at = vi.hoisted(() => ({ path: "/" }));
vi.mock("$app/state", () => ({
  get page() {
    return { url: new URL(`http://localhost${at.path}`), route: { id: "/" } };
  },
}));

// Before rather than after: the unmount that ends a test slides its rows out
// after this file's own cleanup has run.
beforeEach(() => {
  slid.calls = [];
});

afterEach(() => {
  // A key pressed in one test would leave the next one's pointer offering nothing.
  void fireEvent.pointerDown(document.body);
  editOnOpen.forget();
  forgetSecondTap();
  quick.close();
  notices.clear();
  went.to = [];
  replaced.urls = [];
  at.path = "/";
  localStorage.clear();
});

function queued(...ids: string[]) {
  return (request: Request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: ids.map((id) => anItem(id)) })
      : json(200, { values: [] });
}

/** A row is selected on its own stamp, which is the row's title. */
function open(at: number) {
  return fireEvent.click(stamps(false)[at]!);
}

/** The rows' own buttons: the order chooser answers `expanded` too. */
function stamps(expanded: boolean) {
  return screen.queryAllByRole("button", {
    expanded,
    name: /^\d{4}-\d{2}-\d{2}/,
  });
}

/** What the selected row offers: the keys' commands, there being no strip. */
const offered = (id: CommandId) => commandOf(id);
const refused = (id: CommandId) => offered(id)?.refusal !== undefined;

async function run(id: CommandId) {
  const command = offered(id);
  if (command !== undefined && "run" in command) await command.run();
  await tick();
}

/** Discarding is the quick tier: it acts from the row, at once. */
async function discard() {
  await run("discard");
}

test("discards with the pool unreachable, and says what it cannot queue", async () => {
  const transport = pool(queued("one"));
  online(false);

  render(Queue);
  await screen.findByText("one");
  transport.unreachable(true);

  // Processing happens in the row, so the actions are behind opening it.
  await fireEvent.click(stamps(false)[0]!);

  // The door itself never closes: what a decision needs of the pool is said
  // by the surface behind it. On the row, discarding is the one decision that
  // needs nothing of the pool.
  expect(refused("process")).toBe(false);
  expect(refused("manual")).toBe(true);
  expect(refused("discard")).toBe(false);

  await discard();

  // The pool never answered it, and the decision was made all the same.
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
  expect(notices.shown.at(-1)?.what).toBe("discarded");
});

test("opens one row at a time, in place", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await open(0);
  expect(stamps(true)).toHaveLength(1);

  await open(0);

  // The second row's stamp, the first one now being expanded.
  expect(stamps(true)).toHaveLength(1);
});

/** The queue holds unrouted items, so opening one has nothing to ask about. */
test("opens a row without asking where an item has never been, and without saying so", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  // Every row on the queue is unrouted, so a word saying so says nothing.
  expect(screen.queryByText("unrouted")).toBeNull();

  await open(0);

  expect(offered("process")).toBeDefined();
  expect(asked()).not.toContain("GET /v1/items/one/routing");
});

test("draws the way to add to the queue even when the queue is empty", async () => {
  pool(queued());

  render(Queue);

  expect(await screen.findByText("Queue is empty.")).toBeDefined();
  expect(screen.getByLabelText("What to capture")).toBeDefined();
});

test("reads the drained queue as the thing it was working toward", async () => {
  pool(queued());

  const { container } = render(Queue);

  // One line where the rows were, and no row drawn beside it: the register
  // stays, empty, for the first capture to slide into.
  expect(await screen.findByText("Queue is empty.")).toBeDefined();
  expect(screen.queryByText("zero")).toBeNull();
  expect(container.querySelector("[data-row]")).toBeNull();
});

test("offers the edit on an unprocessed row and not on a processed one", async () => {
  pool((request: Request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, {
          values: [
            anItem("mine"),
            // Held from an earlier read: the pool would not answer it as work.
            anItem("gone", { revisedInto: ["later"] }),
          ],
        })
      : json(200, { values: [] }),
  );

  render(Queue);
  await screen.findByText("mine");

  await open(1);
  expect(offered("edit")).toBeUndefined();
  expect(screen.getByText("Revised")).toBeDefined();

  await open(0);
  expect(offered("edit")).toBeDefined();
});

function taken(request: Request) {
  return request.json().then((body) => {
    const envelope = body as {
      id: string;
      source: string;
      payload: { assets: { slot: string; asset: string }[] };
    };
    return json(201, {
      kind: "captured",
      item: anItem(envelope.id, {
        source: envelope.source,
        payload: envelope.payload as ReturnType<typeof anItem>["payload"],
        // Resolved, as every read that answers an item does: what an
        // attachment is, is the pool's answer and not the envelope's.
        ...(envelope.payload.assets.length === 0
          ? {}
          : {
              assets: envelope.payload.assets.map((reference) => ({
                id: reference.asset,
                filename: "shot.png",
                mime: "image/png",
                blob: "sha-256:whatever",
                bytes: 5,
              })),
            }),
      }),
      matchedOn: "id",
    });
  });
}

async function capture(said: string) {
  const written = screen.getByLabelText("What to capture");
  await fireEvent.input(written, { target: { value: said } });
  return fireEvent.click(screen.getByRole("button", { name: "Capture" }));
}

/** A row comes and goes by sliding, by day or not: a read is what draws still. */
test.each(["by day"] as const)(
  "a captured row slides in and a released one slides out, read %s",
  async () => {
    let queued = [anItem("one")];
    pool((request) => {
      const route = routeOf(request);
      if (route === "GET /v1/queue") return json(200, { values: queued });
      if (route === "POST /v1/items/one/archive") {
        queued = [];
        return json(204, undefined);
      }
      if (route === "POST /v1/captures") return taken(request);
      return json(200, { values: [] });
    });

    render(Queue);
    await screen.findByText("one");
    expect(moved("one")).toBe(false);

    await capture("just written");
    await screen.findByText("just written");
    expect(moved("just written")).toBe(true);

    const row = screen.getByText("one").closest<HTMLElement>("[data-row]")!;
    await fireEvent.click(
      within(row).getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ }),
    );
    await discard();
    await fireEvent.keyDown(window, { key: "Escape" });
    await vi.waitFor(() => {
      expect(screen.queryByText("one")).toBeNull();
    });
    expect(moved("one")).toBe(true);
  },
);

/** A drained queue is still a list: the first row into it and the last out of it move. */
test.each(["timeline", "index"] as const)(
  "the first row into a drained queue slides in, and the last one out slides out, in the %s",
  async (view) => {
    rememberView(view);
    pool((request) =>
      routeOf(request) === "POST /v1/captures"
        ? taken(request)
        : json(200, { values: [] }),
    );

    render(Queue);
    await screen.findByText("Queue is empty.");

    await capture("into the empty queue");
    await screen.findByText("into the empty queue");
    expect(screen.queryByText("Queue is empty.")).toBeNull();
    expect(moved("into the empty queue")).toBe(true);

    await fireEvent.keyDown(window, { key: "Escape" });
    await fireEvent.keyDown(window, { key: "j" });
    await fireEvent.keyDown(window, { key: "D" });
    await fireEvent.keyDown(window, { key: "Escape" });
    await screen.findByText("Queue is empty.");
    // Once in, once out.
    expect(
      slid.calls.filter(
        (call) =>
          call.still === false &&
          call.node.textContent?.includes("into the empty queue"),
      ),
    ).toHaveLength(2);
  },
);

test("says a capture is pending until the pool has taken it", async () => {
  const transport = pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? taken(request)
      : json(200, { values: [] }),
  );

  render(Queue);
  await screen.findByText("Queue is empty.");
  transport.unreachable(true);

  await capture("made with the pool out of reach");
  await screen.findByText("made with the pool out of reach");
  expect(
    await screen.findByRole("img", { name: "waiting to send" }),
  ).toBeDefined();

  transport.unreachable(false);
  await client.drain();

  await vi.waitFor(() => {
    expect(screen.queryByRole("img", { name: "waiting to send" })).toBeNull();
  });
  expect(screen.getByText("made with the pool out of reach")).toBeDefined();
});

test("draws a capture that has waited long already as waiting at once", async () => {
  const transport = pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? taken(request)
      : json(200, { values: [] }),
  );
  transport.unreachable(true);
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    vi.setSystemTime(Date.parse("2026-09-30T09:00:00.000Z"));
    await client.capture({ channel: "web-manual", text: "made an hour ago" });
    vi.setSystemTime(Date.parse("2026-09-30T10:00:00.000Z"));

    render(Queue);
    await screen.findByText("made an hour ago");

    expect(screen.getByRole("img", { name: "waiting to send" })).toBeDefined();
  } finally {
    vi.useRealTimers();
  }
});

test("does not draw a refused operation as pending", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/items/one/archive"
      ? json(409, { error: { code: "already-archived" } })
      : queued("one")(request),
  );

  render(Queue);
  await screen.findByText("one");

  await fireEvent.click(stamps(false)[0]!);
  await discard();

  // The pool put the row back, and the operation it refused is still held.
  // The mark is drawn while the operation is in flight, so this waits for the
  // refusal rather than reading the row in the window before it lands.
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
    expect(screen.queryByText("Queue is empty.")).toBeNull();
    expect(screen.queryByRole("img", { name: "waiting to send" })).toBeNull();
  });
});

test("says nothing in the register about a queue the pool has not answered for", async () => {
  const transport = pool(queued("one"));
  transport.unreachable(true);

  render(Queue);
  await screen.findByText(NO_MORE_OFFLINE);

  // The chrome carries the offline mark, the foot says what it costs; the
  // register repeats neither that nor what the surface is drawn from.
  expect(screen.queryByText("queue")).toBeNull();
  expect(screen.queryByText("the daemon is not reachable")).toBeNull();
  expect(screen.queryByText("Queue is empty.")).toBeNull();
});

test("draws a picture before it is sent, and the pool's copy after", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("PUT /v1/assets/")) {
      return json(201, { id: route.slice("PUT /v1/assets/".length) });
    }
    return route === "POST /v1/captures"
      ? taken(request)
      : json(200, { values: [] });
  });

  render(Queue);
  await screen.findByText("Queue is empty.");
  transport.unreachable(true);

  await fireEvent.change(screen.getByLabelText("Files to capture"), {
    target: {
      files: [new File(["bytes"], "shot.png", { type: "image/png" })],
    },
  });
  await capture("a picture");

  const drawn = await vi.waitFor(() => {
    const image = document.querySelector("img");
    expect(image).not.toBeNull();
    return image as HTMLImageElement;
  });
  // Its own bytes: nothing has been uploaded, so the pool's URL would be broken.
  expect(drawn.getAttribute("src")).not.toContain("/v1/assets/");

  transport.unreachable(false);
  await client.drain();

  await vi.waitFor(() => {
    expect(document.querySelector("img")?.getAttribute("src")).toContain(
      "/v1/assets/",
    );
  });
});

test("offers the way to an item without taking the gesture that opens the row", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  // Triage is opening a row in place, and the address is behind that rather
  // than instead of it.
  expect(offered("open")).toBeUndefined();

  await open(0);
  const open_ = offered("open");
  expect(open_ !== undefined && "href" in open_ ? open_.href : "").toBe(
    "/items/one",
  );
  expect(stamps(true)).toHaveLength(1);
});

test("a route takes no room on a queue row: the feed keeps its record line", async () => {
  pool((request) => {
    switch (routeOf(request)) {
      case "GET /v1/queue":
        return json(200, {
          values: [
            anItem("one", {
              routing: {
                records: 1,
                pending: 0,
                to: [{ kind: "destination", destination: "vault" }],
                templates: [],
              },
            }),
          ],
        });
      case "GET /v1/items/one/routing":
        return json(200, {
          values: [
            {
              id: "rec",
              item: "one",
              target: {
                kind: "destination",
                destination: "vault",
                capability: "create-note",
                arguments: { directory: "drafts" },
              },
              state: "delivered",
              at: "2026-08-19T22:14:00.000Z",
            },
          ],
        });
      default:
        return json(200, { values: [] });
    }
  });

  render(Queue);
  await screen.findByText("one");
  await open(0);

  await tick();
  expect(screen.queryByRole("link", { name: /drafts/ })).toBeNull();
});

test("a row that leaves the queue says where it went", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: [anItem("one")] });
    }
    if (route === "POST /v1/items/one/mark-processed") {
      return json(200, {
        id: "r",
        item: "one",
        at: "2026-09-03T10:00:00.000Z",
        state: "delivered",
        target: { kind: "user" },
      });
    }
    return json(200, { values: [] });
  });

  render(Queue);
  await screen.findByText("one");
  await open(0);

  await run("manual");
  await markInPlace();

  await vi.waitFor(() => {
    expect(notices.shown.map((notice) => notice.what)).toContain("manual");
  });
  expect(notices.shown.at(-1)?.offer?.label).toBe("undo");
});

test("discarding says so, and offers the row back", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");
  await open(0);

  await discard();

  await vi.waitFor(() => {
    expect(notices.shown.map((notice) => notice.what)).toContain("discarded");
  });
  const said = notices.shown.at(-1);
  expect(said?.alarm).toBeUndefined();
  expect(said?.offer?.label).toBe("undo");
  // The row it was made on is one look away from being gone.
  expect(said?.href).toBe("/items/one");
});

test("one discard's offer stands at a time, however many rows go", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await open(0);
  await discard();
  await vi.waitFor(() => {
    expect(notices.shown).toHaveLength(1);
  });

  // The selection has moved to the row that took the first one's place.
  await discard();

  await vi.waitFor(() => {
    expect(
      notices.shown.filter((notice) => notice.what === "discarded"),
    ).toHaveLength(1);
  });
});

/** The row is still there to say it: a notice would be a second voice. */
test("tagging says nothing in the corner", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");
  await open(0);

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const field = screen.getByLabelText("Add a tag");
  await fireEvent.input(field, { target: { value: "research" } });
  await fireEvent.keyDown(field, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(notices.shown).toHaveLength(0);
});

/** What is typed goes to whatever has the focus, as a browser sends it. */
async function typing(words: string) {
  for (const key of words) {
    const at = document.activeElement ?? document.body;
    const went = await fireEvent.keyDown(at, { key });
    if (went && at instanceof HTMLInputElement) {
      await fireEvent.input(at, { target: { value: at.value + key } });
    }
  }
}

const enter = () =>
  fireEvent.keyDown(document.activeElement!, { key: "Enter" });

test("several tags typed one after another all land, and no letter of them reaches a command", async () => {
  const carried: string[] = [];
  pool(async (request) => {
    if (routeOf(request) !== "POST /v1/items/one/tag") {
      return queued("one", "two")(request);
    }
    carried.push(((await request.clone().json()) as { tag: string }).tag);
    return json(200, {
      ...anItem("one"),
      tags: carried.map((name) => ({
        name,
        by: { kind: "person" },
        addedAt: new Date().toISOString(),
      })),
    });
  });

  render(Queue);
  await screen.findByText("one");
  await open(0);
  await fireEvent.keyDown(window, { key: "t" });
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  await typing("urgent");
  await enter();
  await typing("rD");
  expect(quick.item).toBeUndefined();
  expect(asked()).not.toContain("POST /v1/items/one/archive");
  await enter();
  await vi.waitFor(() => expect(carried).toEqual(["urgent", "rD"]));
  await vi.waitFor(() =>
    expect(document.querySelector("[data-tag='rD']")).not.toBeNull(),
  );
  await typing("Dr");
  await enter();

  await vi.waitFor(() => expect(carried).toEqual(["urgent", "rD", "Dr"]));
  expect(document.activeElement).toBe(line);
  expect(asked()).not.toContain("POST /v1/items/one/archive");
  expect(quick.item).toBeUndefined();
});

/** A template fired by `route/research`, its route `r1`, on a queue of "one" and "two". */
async function firing(template: Record<string, unknown> = {}) {
  let routed = false;
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "Research",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "create",
            arguments: {},
            folder: "create",
            triggerTag: "route/research",
            fired: { records: 0 },
            ...template,
          },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [] });
    }
    if (route === "POST /v1/items/one/tag") {
      routed = true;
      return filedBy(["route/research"]);
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [] });
    }
    return queued(...(routed ? ["two"] : ["one", "two"]))(request);
  });
  await client.templates.load();
}

test("a row whose tag line the pointer opened is selected, so a trigger tag's route ending leaves the row and the caret", async () => {
  await firing();
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.pointerMove(row, { screenX: 1 });
  await fireEvent.pointerEnter(row);
  await fireEvent.click(
    await within(row).findByRole("button", { name: "Add a tag" }),
  );
  expect(stamps(true)).toHaveLength(1);
  const line = within(row).getByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  await typing("route/research");
  await enter();
  await vi.waitFor(() => {
    expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  });
  await vi.waitFor(() => expect(firings.awaited).toEqual([]), {
    timeout: 5_000,
  });
  await tick();

  expect(row.isConnected).toBe(true);
  expect(document.activeElement).toBe(line);
  await typing("Dr");
  expect((line as HTMLInputElement).value).toBe("Dr");
  expect(quick.item).toBeUndefined();
  expect(asked()).not.toContain("POST /v1/items/two/archive");
});

/** Nothing behind an open modal can take the focus, which jsdom lets it. */
function modalsHoldFocus() {
  const focus = HTMLElement.prototype.focus;
  const held = vi
    .spyOn(HTMLElement.prototype, "focus")
    .mockImplementation(function (this: HTMLElement, options) {
      const modal = document.querySelector("dialog[open]");
      if (modal === null || modal.contains(this)) focus.call(this, options);
    });
  onTestFinished(() => held.mockRestore());
}

test("a tag line opened beside an unsaved edit is not left open under its question", async () => {
  modalsHoldFocus();
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  await open(0);
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.blur();

  const other = document.querySelector("[data-row='two']") as HTMLElement;
  await fireEvent.pointerMove(other, { screenX: 2 });
  await fireEvent.pointerEnter(other);
  await fireEvent.click(
    await within(other).findByRole("button", { name: "Add a tag" }),
  );
  expect(dialog()).not.toBeNull();
  await vi.waitFor(() => {
    expect(screen.queryByRole("combobox", { name: "Add a tag" })).toBeNull();
  });
});

test("a marked row's trigger tag that asks leaves no line open under the batch's question", async () => {
  modalsHoldFocus();
  await firing({ asked: { heading: { label: "list" } } });
  render(Listed);
  await screen.findByText("one");
  await fireEvent.click(stamps(false)[0]!, { ctrlKey: true });
  await fireEvent.click(
    screen.getByRole("button", { name: "Add a tag to every selected item" }),
  );
  await vi.waitFor(() =>
    expect(document.activeElement?.getAttribute("role")).toBe("combobox"),
  );
  await typing("route/research");
  await enter();
  await fireEvent.input(await screen.findByRole("combobox", { name: "list" }), {
    target: { value: "Next" },
  });
  await fireEvent.keyDown(screen.getByRole("combobox", { name: "list" }), {
    key: "Enter",
  });

  const question = await screen.findByRole("dialog", {
    name: /^Route 1 item/,
  });
  await fireEvent.click(within(question).getByRole("button", { name: "Back" }));
  await vi.waitFor(() => {
    expect(
      screen.queryByRole("combobox", {
        name: "Add a tag to every selected item",
      }),
    ).toBeNull();
  });
});

test("a marked row's line takes one tag after another, and is put away by the question a trigger tag asks", async () => {
  await firing();
  render(Listed);
  await screen.findByText("one");
  await fireEvent.click(stamps(false)[0]!, { ctrlKey: true });
  const row = document.querySelector("[data-row='one']") as HTMLElement;

  await fireEvent.click(
    within(row).getByRole("button", {
      name: "Add a tag to every selected item",
    }),
  );
  await typing("idea");
  await enter();
  expect(within(row).getByRole("combobox")).toBe(document.activeElement);

  await typing("route/research");
  await enter();
  const asking = await screen.findByRole("dialog", { name: /^Route 1 item/ });
  await fireEvent.click(within(asking).getByRole("button", { name: "Route" }));
  await vi.waitFor(() => {
    expect(within(row).queryByRole("combobox")).toBeNull();
  });
});

/** The queue read with "one" and "two" each carrying a tag, "two" under the pointer. */
async function pointingAtTagged() {
  const carrying = (id: string) =>
    anItem(id, {
      tags: [
        {
          name: "reading",
          by: { kind: "person" },
          addedAt: new Date().toISOString(),
        },
      ],
    });
  pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [carrying("one"), carrying("two")] })
      : routeOf(request) === "POST /v1/items/two/untag"
        ? json(200, anItem("two"))
        : json(200, { values: [] }),
  );
  render(Listed);
  await screen.findByText("two");
  const row = document.querySelector("[data-row='two']") as HTMLElement;
  return {
    row,
    point: async () => {
      await fireEvent.pointerDown(row);
      await fireEvent.pointerEnter(row);
      await within(row).findByRole("button", { name: "Add a tag" });
    },
  };
}

test.each(["Add a tag", "remove reading"])(
  "t with the focus on a row's `%s` opens that row's line, whichever row is selected",
  async (name) => {
    for (const other of [false, true]) {
      const { row, point } = await pointingAtTagged();
      if (other) await open(0);
      await point();
      within(row).getByRole("button", { name }).focus();
      await fireEvent.keyDown(document.activeElement!, { key: "t" });

      const line = await screen.findByRole("combobox", { name: "Add a tag" });
      expect(row.contains(line)).toBe(true);
      await vi.waitFor(() => expect(document.activeElement).toBe(line));
      expect(stamps(true)).toHaveLength(1);
      cleanup();
    }
  },
);

test("t after a tag is taken off a row that is not selected opens that row's line", async () => {
  const { row, point } = await pointingAtTagged();
  await open(0);
  await point();
  const off = within(row).getByRole("button", { name: "remove reading" });
  off.focus();
  await fireEvent.click(off);
  await vi.waitFor(() => {
    expect(row.querySelector("[data-tag='reading']")).toBeNull();
  });
  expect(row.contains(document.activeElement)).toBe(true);

  await fireEvent.keyDown(document.activeElement!, { key: "t" });
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  expect(row.contains(line)).toBe(true);
});

test("mod-enter on the emptied tag line saves an edit, and on a row with nothing to commit only closes the line", async () => {
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  await open(0);
  await fireEvent.keyDown(window, { key: "t" });
  const bare = await screen.findByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(bare));
  await fireEvent.keyDown(bare, { key: "Enter", ctrlKey: true });
  expect(screen.queryByRole("combobox", { name: "Add a tag" })).toBeNull();
  expect(quick.item).toBeUndefined();

  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.blur();
  await fireEvent.keyDown(window, { key: "t" });
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/edit");
  });
});

/** The offer's rows are the chooser's, and a click on one is not a click on the row. */
test("a tag taken from the offer with the mouse leaves the row selected", async () => {
  pool(queued("one"));

  const { container } = render(Queue);
  await screen.findByText("one");
  await open(0);

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  await fireEvent.input(screen.getByLabelText("Add a tag"), {
    target: { value: "research" },
  });
  // Gone with the take, as it is under reduced motion or a long press, so the
  // click the press ends in lands on the row beneath.
  await fireEvent.mouseDown(screen.getByRole("option", { name: /research/ }));
  const beneath = container.querySelector("[data-body]")!;
  await fireEvent.mouseUp(beneath);
  await fireEvent.click(beneath, { detail: 1 });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(container.querySelectorAll("[data-selected]")).toHaveLength(2);
});

test("the queue is not empty while its last row is held", async () => {
  let queued = [anItem("one")];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/one/archive") {
      queued = [];
      return json(204, undefined);
    }
    return json(200, { values: [] });
  });

  render(Queue);
  await screen.findByText("one");
  await open(0);
  await discard();
  await screen.findByText("Discarded");

  expect(screen.queryByText("Queue is empty.")).toBeNull();

  await fireEvent.keyDown(window, { key: "Escape" });
  await screen.findByText("Queue is empty.");
});

test("on a phone a double tap opens the item editing, and routes nothing", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  const one = await screen.findByText("one");

  await fireEvent.click(one, { detail: 1 });
  await fireEvent.click(one, { detail: 2 });
  await fireEvent.dblClick(one);

  expect(quick.item).toBeUndefined();
  expect(went.to).toEqual(["/items/one"]);
  expect(editOnOpen.take("one")).toBe(true);
});

/** The first tap on the selected row has already opened it; the second is still the double's. */
test("on a phone a second tap close behind the one that opened the selected row opens it editing", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  const one = await screen.findByText("one");
  await fireEvent.click(one);

  vi.useFakeTimers();
  try {
    await fireEvent.click(one);
    expect(went.to).toEqual(["/items/one"]);
    await vi.advanceTimersByTimeAsync(DOUBLE_TAP - 50);
    await fireEvent.click(document.body);
    expect(editOnOpen.take("one")).toBe(true);

    await fireEvent.click(screen.getByText("two"));
    await fireEvent.click(screen.getByText("two"));
    await vi.advanceTimersByTimeAsync(DOUBLE_TAP + 50);
    await fireEvent.click(document.body);
    expect(editOnOpen.id).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});

test("on a phone edit opens the item editing rather than the row", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await fireEvent.click(await screen.findByText("one"));

  await fireEvent.keyDown(window, { key: "e" });

  expect(screen.queryByLabelText("What it says")).toBeNull();
  expect(went.to).toEqual(["/items/one"]);
  expect(editOnOpen.take("one")).toBe(true);
});

test("on a phone a double tap on an index line opens the item editing", async () => {
  viewport(390);
  pool(queued("one"));
  rememberView("index");
  render(Queue);

  await fireEvent.click(await screen.findByText("one"), { detail: 1 });
  // The first tap opened the line into its row, which takes the rest of the double.
  const opened = screen.getByText("one");
  await fireEvent.click(opened, { detail: 2 });
  await fireEvent.dblClick(opened);

  expect(quick.item).toBeUndefined();
  expect(went.to).toEqual(["/items/one"]);
  expect(editOnOpen.take("one")).toBe(true);
});

test("on a phone a double tap while marking stays on the queue, the marks kept", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await fireEvent.click(await screen.findByText("one"), { ctrlKey: true });
  await screen.findByText("1 selected");

  const two = screen.getByText("two");
  await fireEvent.click(two, { detail: 1 });
  await fireEvent.click(two, { detail: 2 });
  await fireEvent.dblClick(two);

  expect(went.to).toEqual([]);
  expect(editOnOpen.id).toBeUndefined();
  expect(screen.getByText("2 selected")).toBeDefined();
});
/** Left for the item and come back to with back. */
async function cameBack() {
  cleanup();
  arriving("popstate");
  render(Queue);
  await screen.findByText("two");
}

test("come back to, the queue has the row it was left with selected, and walks on from it", async () => {
  pool(queued("one", "two", "three"));
  render(Queue);
  await screen.findByText("two");
  await open(1);

  await cameBack();

  await vi.waitFor(() => {
    expect(stamps(true)).toHaveLength(1);
  });
  expect(stampOf("two").getAttribute("aria-expanded")).toBe("true");
  await fireEvent.keyDown(window, { key: "j" });
  await vi.waitFor(() => {
    expect(stampOf("three").getAttribute("aria-expanded")).toBe("true");
  });
});

test("come to rather than back, the queue has nothing selected", async () => {
  pool(queued("one", "two"));
  render(Queue);
  await screen.findByText("two");
  await open(1);

  cleanup();
  render(Queue);
  await screen.findByText("two");
  await tick();

  expect(stamps(true)).toHaveLength(0);
});

test("come back to with a row selected, the keys are the row's and not the capture box's", async () => {
  pool(queued("one", "two"));
  render(Queue);
  await screen.findByText("two");
  await open(1);

  await cameBack();
  await vi.waitFor(() => {
    expect(stamps(true)).toHaveLength(1);
  });

  expect(document.activeElement).not.toBe(
    screen.getByLabelText("What to capture"),
  );
  await fireEvent.keyDown(window, { key: "D" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/two/archive");
  });
});

test("come back to, a selected row the queue no longer holds is drawn where its order puts it", async () => {
  const one = anItem("one", { createdAt: "2026-09-12T08:00:00.000Z" });
  const two = anItem("two", { createdAt: "2026-09-12T09:00:00.000Z" });
  const three = anItem("three", { createdAt: "2026-09-12T10:00:00.000Z" });
  const routed = {
    ...two,
    routing: { records: 1, pending: 0, to: [], templates: [] },
  };
  const away = { routed: false };
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, {
        values: away.routed ? [one, three] : [one, two, three],
      });
    }
    if (route === "GET /v1/items/two") return json(200, routed);
    return json(200, { values: [] });
  });
  render(Queue);
  await screen.findByText("three");
  await open(1);

  // Routed while the person was on its page: the queue holds it no more.
  away.routed = true;
  await client.item("two");
  cleanup();
  arriving("popstate");
  render(Queue);
  await screen.findByText("two");
  await screen.findByText("three");
  await vi.waitFor(() => {
    expect(stampOf("two").getAttribute("aria-expanded")).toBe("true");
  });

  const [first, second, third] = ["one", "two", "three"].map((id) =>
    screen.getByText(id),
  );
  expect(
    first!.compareDocumentPosition(second!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    second!.compareDocumentPosition(third!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("leaves the caret out of the capture field on arrival, so the keys are the queue's", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  const field = screen.getByLabelText("What to capture");
  expect(document.activeElement).not.toBe(field);
  await fireEvent.keyDown(window, { key: "f" });
  expect((field as HTMLTextAreaElement).value).toBe("");
});

/**
 * `Capture` is autofocused on arrival, so the first `esc` is what takes the
 * caret out of it and makes every other key on the surface reachable.
 */
test("the first esc leaves the capture box, and the next one deselects", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  const box = screen.getByLabelText("What to capture");
  box.focus();
  expect(document.activeElement).toBe(box);

  await fireEvent.keyDown(box, { key: "Escape" });
  expect(document.activeElement).not.toBe(box);

  await fireEvent.keyDown(window, { key: "j" });
  expect(stamps(true)).toHaveLength(1);

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(stamps(true)).toHaveLength(0);
});

/** The box is the head of the queue, and selected as a row is. */
test("focusing the capture box selects it, and lets go of the selected row", async () => {
  pool(queued("one"));

  const { container } = render(Queue);
  await screen.findByText("one");
  const form = () => container.querySelector("form")!;
  const box = screen.getByLabelText("What to capture");

  box.focus();
  await fireEvent.keyDown(box, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  expect(stamps(true)).toHaveLength(1);
  expect(form().hasAttribute("data-selected")).toBe(false);

  box.focus();
  await tick();
  expect(stamps(true)).toHaveLength(0);
  expect(form().hasAttribute("data-selected")).toBe(true);
});

/**
 * `esc` in the box leaves the field and keeps the box: `t` tags the capture,
 * `enter` goes back in, `j` goes down to the first row, and `k` from there
 * comes back up into the field.
 */
test("the capture box is walked as the row above the first", async () => {
  pool(queued("one", "two"));

  const { container } = render(Queue);
  await screen.findByText("one");
  const box = screen.getByLabelText("What to capture");
  box.focus();

  await fireEvent.keyDown(box, { key: "Escape" });
  expect(document.activeElement).not.toBe(box);
  expect(container.querySelector("form")!.hasAttribute("data-selected")).toBe(
    true,
  );

  await fireEvent.keyDown(window, { key: "t" });
  const line = await screen.findByRole("combobox", { name: "Tag the capture" });
  await fireEvent.keyDown(line, { key: "Escape" });
  line.blur();

  await fireEvent.keyDown(window, { key: "j" });
  expect(stamps(true)).toHaveLength(1);
  expect(container.querySelector("form")!.hasAttribute("data-selected")).toBe(
    false,
  );

  await fireEvent.keyDown(window, { key: "k" });
  await tick();
  expect(stamps(true)).toHaveLength(0);
  expect(document.activeElement).toBe(box);

  await fireEvent.keyDown(box, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Enter" });
  expect(document.activeElement).toBe(box);
});

test("with the capture box selected, e goes back into the field and mod-enter commits it", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: [anItem("one")] });
    }
    if (route === "POST /v1/items") return json(201, anItem("fresh"));
    return json(200, { values: [] });
  });

  render(Queue);
  await screen.findByText("one");
  const box = screen.getByLabelText("What to capture") as HTMLTextAreaElement;
  box.focus();
  await fireEvent.input(box, { target: { value: "a thought" } });

  await fireEvent.keyDown(box, { key: "Escape" });
  expect(document.activeElement).not.toBe(box);

  await fireEvent.keyDown(window, { key: "e" });
  expect(document.activeElement).toBe(box);

  await fireEvent.keyDown(box, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Enter", metaKey: true });
  await vi.waitFor(() => {
    expect(box.value).toBe("");
  });
});

/** The editable shape publishes its own `back`, so `esc` leaves it before it leaves the selection. */
test("esc leaves the row's editable shape before it leaves the row", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");

  // The caret is in the field it just opened: the first press only leaves it.
  field.focus();
  await fireEvent.keyDown(field, { key: "Escape" });
  expect(document.activeElement).not.toBe(field);
  expect(screen.queryByLabelText("What it says")).not.toBeNull();
  expect(stamps(true)).toHaveLength(1);

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByLabelText("What it says")).toBeNull();
  expect(stamps(true)).toHaveLength(1);

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(stamps(true)).toHaveLength(0);
});

/** `⏎` in the box is a new line; `mod+⏎` is the same press as Save. */
test("mod-enter in the editable shape saves it", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });

  await fireEvent.keyDown(field, { key: "Enter" });
  await fireEvent.keyDown(field, { key: "Enter", shiftKey: true });
  await tick();
  expect(asked()).not.toContain("POST /v1/items/one/edit");
  expect(screen.queryByLabelText("What it says")).not.toBeNull();

  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/edit");
  });
  expect(screen.queryByLabelText("What it says")).toBeNull();
});

const dialog = () =>
  screen.queryByRole("dialog", { name: "lose your changes?" });

/** Leaving an edit with changes asks first, wherever the row has scrolled to. */
test("leaving a row edited with changes asks, and staying goes back into the field", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.blur();

  await fireEvent.keyDown(window, { key: "j" });
  await tick();
  expect(dialog()).not.toBeNull();
  expect(dialog()!.textContent).toContain("one");
  expect(stamps(true)).toHaveLength(1);

  await fireEvent(dialog()!, new Event("cancel", { cancelable: true }));
  await tick();
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(field);
  expect((field as HTMLTextAreaElement).value).toBe("rewritten");
});

test("save in the question saves and goes on; revert lets the changes go and goes on", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  let field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.blur();

  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await tick();
  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Lose changes" }),
  );
  await tick();
  expect(screen.queryByLabelText("What it says")).toBeNull();
  expect(asked()).not.toContain("POST /v1/items/one/edit");

  await fireEvent.keyDown(window, { key: "e" });
  field = await screen.findByLabelText("What it says");
  expect((field as HTMLTextAreaElement).value).toBe("one");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.blur();

  await fireEvent.keyDown(window, { key: "j" });
  await tick();
  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Save" }),
  );
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/edit");
  });
  expect(screen.queryByLabelText("What it says")).toBeNull();
  expect(stamps(true)).toHaveLength(1);
});

/**
 * Closing the dialog hands the focus back to the capture box it was asked
 * from, which is not somebody leaving the edit a second time.
 */
test("staying, asked from the capture box, goes back into the field and asks nothing more", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");
  const box = screen.getByLabelText("What to capture");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.focus();

  box.focus();
  await tick();
  expect(dialog()).not.toBeNull();

  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Keep editing" }),
  );
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(field);
  });
  expect(dialog()).toBeNull();
  expect(stamps(true)).toHaveLength(1);
});

test("saving, asked from the capture box, lands the caret in the box", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");
  const box = screen.getByLabelText("What to capture");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  field.focus();

  box.focus();
  await tick();
  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Save" }),
  );

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/edit");
  });
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(box);
  });
  expect(stamps(true)).toHaveLength(0);
});

/** A capture processed while its edit was open closes the edit, and nothing is said: the person processed it. */
test("an edit whose capture is processed closes quietly", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });

  void client.archive("one");

  await vi.waitFor(() => {
    expect(screen.queryByLabelText("What it says")).toBeNull();
  });
  expect(notices.shown).toHaveLength(0);
  expect(dialog()).toBeNull();
});

/** `enter` opens process on a selected row, and a row being edited is not one to leave that way. */
test("enter does not open process on a row being edited", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  field.blur();

  await fireEvent.keyDown(window, { key: "Enter" });
  expect(went.to).toEqual([]);
});

test("an edit left unchanged closes without asking", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: "rewritten" } });
  await fireEvent.input(field, { target: { value: "one" } });
  field.blur();

  await fireEvent.keyDown(window, { key: "j" });
  await tick();
  expect(dialog()).toBeNull();
  expect(screen.queryByLabelText("What it says")).toBeNull();
});

/** An edit offers the row's tags and nothing that decides it. */
test("while a row is edited only its tags are reached", async () => {
  pool(queued("one", "two"));

  render(Queue);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  expect(screen.queryByRole("button", { name: "Route" })).toBeNull();

  field.blur();
  await fireEvent.keyDown(window, { key: "D" });
  await tick();
  expect(asked()).not.toContain("POST /v1/items/one/archive");

  await fireEvent.keyDown(window, { key: "t" });
  expect(
    await screen.findByRole("combobox", { name: "Add a tag" }),
  ).toBeDefined();
});

const waitingTag = () =>
  screen.queryByTitle("files the item once the edit is saved");

/** Takes a tag through the chooser, the way a person types one. */
async function tagWith(name: string) {
  await fireEvent.keyDown(window, { key: "t" });
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await fireEvent.input(line, { target: { value: name } });
  await fireEvent.keyDown(line, { key: "Enter" });
}

/** Opens the first row's edit, rewrites it, and leaves the field for the row's keys. */
async function editing(text: string) {
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  const field = await screen.findByLabelText("What it says");
  await fireEvent.input(field, { target: { value: text } });
  field.blur();
  return field;
}

/** Sent at once, a trigger tag would file the words from before the edit. */
/** The queue holding `one`, answering its edit as the pool amending it. */
function amending(request: Request) {
  return routeOf(request) === "POST /v1/items/one/edit"
    ? json(200, { kind: "amended", item: anItem("one") })
    : queued("one")(request);
}

test("a trigger tag taken while a row is edited waits, and goes after the save", async () => {
  pool(amending);

  render(Queue);
  await screen.findByText("one");

  const field = await editing("as I meant it");
  await tagWith("route/research");
  await tick();

  expect(waitingTag()).not.toBeNull();
  expect(asked()).not.toContain("POST /v1/items/one/tag");

  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  const sent = asked();
  expect(sent.indexOf("POST /v1/items/one/edit")).toBeLessThan(
    sent.indexOf("POST /v1/items/one/tag"),
  );
});

test("a waiting trigger tag goes after the save with what its template asked", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "todo",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "append",
            arguments: { path: "todo.md" },
            asked: { heading: { label: "list" } },
            folder: "create",
            triggerTag: "route/todo",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [] });
    }
    return amending(request);
  });
  await client.templates.load();

  render(Queue);
  await screen.findByText("one");

  const field = await editing("as I meant it");
  await tagWith("route/todo");
  const line = await screen.findByRole("combobox", { name: "list" });
  await fireEvent.input(line, { target: { value: "Next" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await tick();
  expect(waitingTag()).not.toBeNull();

  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(await sent()).toContainEqual({
    tag: "route/todo",
    arguments: { heading: "Next" },
  });
});

test("an edit let go takes a waiting trigger tag with it, and not an ordinary one", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await editing("never mind");
  await tagWith("reading");
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  await tagWith("route/research");
  await tick();
  expect(waitingTag()).not.toBeNull();

  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await tick();
  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Lose changes" }),
  );
  await tick();

  expect(waitingTag()).toBeNull();
  expect(screen.getByRole("button", { name: "remove reading" })).toBeDefined();
  expect(
    asked().filter((request) => request === "POST /v1/items/one/tag"),
  ).toHaveLength(1);
});

/** Opens the first row's edit and leaves the field as it was. */
async function editingUnchanged() {
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "e" });
  (await screen.findByLabelText("What it says")).blur();
}

test("a waiting trigger tag alone asks before the edit is left, and saving it sends no edit", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await editingUnchanged();
  await tagWith("route/research");
  await tick();

  await fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  await tick();
  expect(dialog()).not.toBeNull();

  await fireEvent.click(
    within(dialog()!).getByRole("button", { name: "Save" }),
  );
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(asked()).not.toContain("POST /v1/items/one/edit");
});

test("a waiting trigger tag comes off unsent, and the edit's own revert takes the rest", async () => {
  pool(queued("one"));

  render(Queue);
  await screen.findByText("one");

  await editingUnchanged();
  await tagWith("route/one");
  await tagWith("route/two");
  await tick();
  expect(
    screen.getAllByTitle("files the item once the edit is saved"),
  ).toHaveLength(2);

  await fireEvent.click(
    screen.getByRole("button", { name: "remove route/one" }),
  );
  await tick();
  expect(
    screen.getAllByTitle("files the item once the edit is saved"),
  ).toHaveLength(1);

  await fireEvent.click(
    screen.getByRole("button", { name: "remove route/two" }),
  );
  await tick();
  expect(waitingTag()).toBeNull();
  expect(screen.queryByLabelText("What it says")).not.toBeNull();
  expect(asked()).not.toContain("POST /v1/items/one/tag");
});

test("a trigger tag on a row asks what its template asks, and sends it with the tag", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "todo",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "append",
            arguments: { path: "todo.md" },
            asked: { heading: { label: "list" } },
            folder: "create",
            triggerTag: "route/todo",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [] });
    }
    return queued("one")(request);
  });
  await client.templates.load();

  render(Queue);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "j" });
  await tagWith("route/todo");

  const line = await screen.findByRole("combobox", { name: "list" });
  expect(asked()).not.toContain("POST /v1/items/one/tag");
  await fireEvent.input(line, { target: { value: "Next" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(await sent()).toContainEqual({
    tag: "route/todo",
    arguments: { heading: "Next" },
  });
});

test("a trigger tag whose last asked field is left to its default sends what was given", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "todo",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "append",
            arguments: { heading: "Inbox" },
            asked: { path: { label: "note" }, heading: { label: "list" } },
            folder: "create",
            triggerTag: "route/todo",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [] });
    }
    return queued("one")(request);
  });
  await client.templates.load();

  render(Queue);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "j" });
  await tagWith("route/todo");

  const note = await screen.findByRole("combobox", { name: "note" });
  await fireEvent.input(note, { target: { value: "todo.md" } });
  await fireEvent.keyDown(note, { key: "Enter" });
  const list = await screen.findByRole("combobox", { name: "list" });
  await fireEvent.keyDown(list, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(await sent()).toContainEqual({
    tag: "route/todo",
    arguments: { path: "todo.md" },
  });
});

/** A row's own stamp, found by the words it holds. */
function stampOf(said: string) {
  const row = screen.getByText(said).closest("[data-row]") as HTMLElement;
  return within(row).getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ });
}

/** The list head, drawn only while rows are selected; the page stands in for it otherwise. */
const head = () =>
  (document.querySelector("[data-head]") as HTMLElement | null) ??
  document.body;

test("a route in its window keeps its row, counting down with Cancel", async () => {
  let held = ["one", "two"];
  const cancelled: string[] = [];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: held.map((id) => anItem(id)) });
    }
    if (route === "POST /v1/routing/r1/cancel") {
      cancelled.push(route);
      return json(200, {});
    }
    if (route === "GET /v1/items/one") return json(200, anItem("one"));
    return json(200, { values: [] });
  });

  render(Listed);
  await screen.findByText("one");

  firings.opened({
    record: "r1",
    item: "one",
    name: "Vault",
    until: Date.now() + 10_000,
  });
  held = ["two"];
  await client.loadQueue();

  // Off the queue in the pool's eyes, and still drawn while its window is open.
  const line = await screen.findByText(/Routing by/);
  expect(line.closest("[data-row]")?.getAttribute("data-row")).toBe("one");
  expect(screen.getByText("10s")).toBeDefined();

  await fireEvent.click(
    screen.getByRole("button", { name: "Cancel routing Vault" }),
  );
  await vi.waitFor(() => {
    expect(cancelled).toEqual(["POST /v1/routing/r1/cancel"]);
  });

  // Called off, it is work again: the row stays, and says nothing of a route.
  await vi.waitFor(() => {
    expect(screen.queryByText(/Routing by/)).toBeNull();
  });
  expect(document.querySelector('[data-row="one"]')).not.toBeNull();
});

test("two routes in their windows on one row are both said, each with its own Cancel", async () => {
  let held = ["one", "two"];
  pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: held.map((id) => anItem(id)) })
      : json(200, { values: [] }),
  );

  render(Listed);
  await screen.findByText("one");

  const until = Date.now() + 10_000;
  firings.opened({ record: "r1", item: "one", name: "Vault", until });
  firings.opened({ record: "r2", item: "one", name: "Wiki", until });
  held = ["two"];
  await client.loadQueue();

  await vi.waitFor(() => {
    expect(screen.getAllByText(/Routing by/)).toHaveLength(2);
  });
  expect(document.querySelectorAll('[data-row="one"]')).toHaveLength(1);
  for (const name of ["Vault", "Wiki"]) {
    expect(
      screen.getByRole("button", { name: `Cancel routing ${name}` }),
    ).toBeDefined();
  }
});

test("x takes back the selected row's route while it is in its window", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: ["one", "two"].map((id) => anItem(id)) });
    }
    return json(200, { values: [] });
  });
  render(Listed);
  await screen.findByText("one");
  const until = Date.now() + 10_000;
  firings.opened({ record: "r2", item: "two", name: "Vault", until });
  const cancels = () => asked().filter((one) => one.endsWith("/cancel"));

  await fireEvent.keyDown(window, { key: "x" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "x" });
  expect(cancels()).toEqual([]);

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "x" });
  await vi.waitFor(() =>
    expect(cancels()).toEqual(["POST /v1/routing/r2/cancel"]),
  );
});

test("x with several in their windows asks which, and past the window does nothing", async () => {
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const until = Date.now() + 10_000;
  firings.opened({ record: "r1", item: "one", name: "Vault", until });
  firings.opened({ record: "r2", item: "one", name: "Wiki", until });
  firings.opened({
    record: "r3",
    item: "one",
    name: "Late",
    until: Date.now() - 1_000,
  });
  await fireEvent.keyDown(window, { key: "j" });

  expect(choicesOf("cancel-route").map((one) => one.label)).toEqual([
    "Vault",
    "Wiki",
  ]);
  online(false);
  await tick();
  expect(commandOf("cancel-route")).toBeUndefined();
});

/** Whether `row` is ever taken out of the document, however soon it is put back. */
function watchDropped(row: Element): () => boolean {
  let dropped = false;
  const watching = new MutationObserver((changes) => {
    for (const change of changes) {
      for (const gone of change.removedNodes) {
        if (gone === row || gone.contains(row)) dropped = true;
      }
    }
  });
  watching.observe(document.body, { childList: true, subtree: true });
  return () => {
    watching.disconnect();
    return dropped;
  };
}

/** The pool's answer to a tag: the item carrying `tags`, filed by the first. */
function filedBy(tags: readonly string[]) {
  return json(200, {
    ...anItem("one"),
    tags: tags.map((name) => ({
      name,
      by: { kind: "person" },
      addedAt: new Date().toISOString(),
    })),
    routing: { records: 1, pending: 1, to: [], templates: [] },
  });
}

test("a tag put on a row in its window is drawn on it", async () => {
  let carried = ["route/research"];
  pool((request) =>
    routeOf(request) === "POST /v1/items/one/tag"
      ? filedBy(carried)
      : queued("one", "two")(request),
  );

  render(Listed);
  await screen.findByText("one");
  firings.opened({
    record: "r1",
    item: "one",
    name: "Research",
    until: Date.now() + 10_000,
  });
  await client.tag("one", "route/research");
  await client.drain();
  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  await screen.findByText(/Routing by/);

  carried = ["route/research", "idea"];
  await client.tag("one", "idea");
  await client.drain();
  await vi.waitFor(() => {
    expect(
      document.querySelector('[data-row="one"] [data-tag="idea"]'),
    ).not.toBeNull();
  });
});

test("a row a trigger tag files is the same row while its route is looked up", async () => {
  let answer = (): void => {};
  const answered = new Promise<void>((done) => (answer = done));
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "Research",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "create",
            arguments: {},
            folder: "create",
            triggerTag: "route/research",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route === "POST /v1/items/one/tag") return filedBy(["route/research"]);
    if (route === "GET /v1/items/one/routing") {
      await answered;
      return json(200, { values: [] });
    }
    return queued("one", "two")(request);
  });
  await client.templates.load();

  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;
  const dropped = watchDropped(row);

  const saying = tagged("one", "route/research");
  await client.drain();
  await tick();
  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);

  // Nothing found: the tag fired nothing, and the row goes as the pool says.
  answer();
  await saying;
  await vi.waitFor(() => {
    expect(document.querySelector('[data-row="one"]')).toBeNull();
  });
});

test("a row a trigger tag files stays while the log hears of the firing before the tag's answer", async () => {
  let answer = (): void => {};
  const answered = new Promise<void>((done) => (answer = done));
  let heard = false;
  const at = new Date().toISOString();
  const baseline = {
    id: "a0",
    at: "2026-01-01T00:00:00.000Z",
    kind: "captured",
    subject: "two",
    detail: {},
  };
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "Research",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "create",
            arguments: {},
            folder: "create",
            triggerTag: "route/research",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route === "GET /v1/actions") {
      return json(200, {
        values: heard
          ? [
              {
                id: "a1",
                at,
                kind: "template-fired",
                subject: "one",
                detail: { record: "r1" },
              },
              baseline,
            ]
          : [baseline],
      });
    }
    if (route === "POST /v1/items/one/tag") {
      await answered;
      return filedBy(["route/research"]);
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, {
        values: [
          {
            id: "r1",
            item: "one",
            at,
            state: "pending",
            applied: {
              template: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
              firedByTag: true,
            },
            target: {
              kind: "destination",
              destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
              capability: "create",
              arguments: {},
            },
          },
        ],
      });
    }
    if (route === "GET /v1/items/one") return filedBy(["route/research"]);
    return queued("one", "two")(request);
  });
  await client.templates.load();
  const told: string[] = [];
  const watching = client.actions.watch().subscribe((since) => {
    for (const one of since.actions) told.push(one.id);
  });

  render(Listed);
  await screen.findByText("one");
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/actions");
  });
  const row = document.querySelector('[data-row="one"]')!;
  const dropped = watchDropped(row);

  const saying = tagged("one", "route/research");
  const draining = client.drain();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });

  // The pool has filed it; the log is read before the tag's answer lands.
  heard = true;
  client.actions.ask();
  await vi.waitFor(() => {
    expect(told).toEqual(["a1"]);
  });
  await tick();

  answer();
  await draining;
  await saying;
  await tick();

  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);
  watching.unsubscribe();
});

test("a row a trigger tag files stays while a tag put on it after is still to send", async () => {
  let answer = (): void => {};
  const answered = new Promise<void>((done) => (answer = done));
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "Research",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "create",
            arguments: {},
            folder: "create",
            triggerTag: "route/research",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route === "POST /v1/items/one/tag") {
      const { tag } = (await request.clone().json()) as { tag: string };
      if (tag === "idea") {
        await answered;
        return filedBy(["route/research", "idea"]);
      }
      return filedBy(["route/research"]);
    }
    return queued("one", "two")(request);
  });
  await client.templates.load();

  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;
  const dropped = watchDropped(row);

  const saying = tagged("one", "route/research");
  const after = tagged("one", "idea");
  const draining = client.drain();
  await vi.waitFor(() => {
    expect(
      asked().filter((one) => one === "POST /v1/items/one/tag"),
    ).toHaveLength(2);
  });
  await tick();

  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);

  answer();
  await draining;
  await Promise.all([saying, after]);
});

test("a trigger tag's route is drawn on its row while a tag put on after it is still to send", async () => {
  let answer = (): void => {};
  const answered = new Promise<void>((done) => (answer = done));
  const at = new Date().toISOString();
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/templates") {
      return json(200, {
        values: [
          {
            id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
            name: "Research",
            destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
            capability: "create",
            arguments: {},
            folder: "create",
            triggerTag: "route/research",
            fired: { records: 0 },
          },
        ],
      });
    }
    if (route === "POST /v1/items/one/tag") {
      const { tag } = (await request.clone().json()) as { tag: string };
      if (tag === "idea") {
        await answered;
        return filedBy(["route/research", "idea"]);
      }
      return filedBy(["route/research"]);
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, {
        values: [
          {
            id: "r1",
            item: "one",
            at,
            state: "pending",
            applied: {
              template: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a90",
              firedByTag: true,
            },
            target: {
              kind: "destination",
              destination: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77",
              capability: "create",
              arguments: {},
            },
          },
        ],
      });
    }
    return queued("one", "two")(request);
  });
  await client.templates.load();

  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;
  const dropped = watchDropped(row);

  const saying = tagged("one", "route/research");
  const after = tagged("one", "idea");
  const draining = client.drain();

  await vi.waitFor(() => {
    expect(firings.open.map((firing) => firing.record)).toEqual(["r1"]);
  });
  expect(read(client.undrained).has("one")).toBe(true);
  await tick();
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);

  answer();
  await draining;
  await Promise.all([saying, after]);
  await tick();
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);
});

test("a catch-up longer than one page reads the queue again, and the rows still on it keep their place", async () => {
  let behind = false;
  const baseline = {
    id: "a0",
    at: "2026-01-01T00:00:00.000Z",
    kind: "captured",
    subject: "one",
    detail: {},
  };
  const newest = Array.from({ length: 25 }, (_, at) => ({
    id: `b${String(at)}`,
    at: new Date().toISOString(),
    kind: "tagged",
    subject: "three",
    by: { kind: "person" },
    detail: { tag: `t${String(at)}` },
  }));
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/actions") {
      return json(
        200,
        behind
          ? {
              values: newest,
              next: "/v1/actions?after=2026-01-01T00:00:01.000Z,b24",
            }
          : { values: [baseline] },
      );
    }
    if (route === "GET /v1/queue") {
      return json(200, {
        values: (behind ? ["one", "three"] : ["one", "two", "three"]).map(
          (id) => anItem(id),
        ),
      });
    }
    return json(200, { values: [] });
  });
  const told: boolean[] = [];
  const watching = client.actions.watch().subscribe((since) => {
    told.push(since.more);
  });

  render(Listed);
  await screen.findByText("three");
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/actions");
  });
  const rows = ["one", "three"].map((id) =>
    document.querySelector(`[data-row="${id}"]`)!,
  );
  const dropped = rows.map((row) => watchDropped(row));
  const queueReads = asked().filter(
    (route) => route === "GET /v1/queue",
  ).length;

  behind = true;
  client.actions.ask();
  await vi.waitFor(() => {
    expect(told).toEqual([true]);
  });
  await vi.waitFor(() => {
    expect(document.querySelector('[data-row="two"]')).toBeNull();
  });
  await tick();

  expect(asked().filter((route) => route === "GET /v1/queue").length).toBe(
    queueReads + 1,
  );
  expect(
    [...document.querySelectorAll("[data-row]")].map((row) =>
      row.getAttribute("data-row"),
    ),
  ).toEqual(["one", "three"]);
  expect(rows.map((row) => row.isConnected)).toEqual([true, true]);
  expect(dropped.map((stop) => stop())).toEqual([false, false]);
  watching.unsubscribe();
});

test("a row routed by hand, unselected, is the same row into its window", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/items/one/route"
      ? json(200, {
          id: "r1",
          item: "one",
          at: new Date().toISOString(),
          state: "pending",
          until: new Date(Date.now() + 10_000).toISOString(),
          target: {
            kind: "destination",
            destination: "vault",
            capability: "create",
            arguments: {},
          },
        })
      : queued("one", "two")(request),
  );

  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;
  const dropped = watchDropped(row);

  await routeHere("one", {
    destination: "vault",
    capability: "create",
    arguments: {},
  });
  await tick();

  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  expect(document.querySelector('[data-row="one"]')).toBe(row);
  expect(dropped()).toBe(false);
});

test("a route's row leaves once its window has closed", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, { values: ["one", "two"].map((id) => anItem(id)) });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r1",
        item: "one",
        at: new Date().toISOString(),
        state: "pending",
        until: new Date(Date.now() + 10_000).toISOString(),
        target: {
          kind: "destination",
          destination: "vault",
          capability: "create",
          arguments: {},
        },
      });
    }
    return json(200, { values: [] });
  });

  render(Listed);
  await screen.findByText("one");
  await routeHere("one", {
    destination: "vault",
    capability: "create",
    arguments: {},
  });
  expect(read(client.queue).items.map((one) => one.id)).toEqual(["two"]);
  await screen.findByText(/Routing by/);

  firings.closed("r1");
  await vi.waitFor(() => {
    expect(document.querySelector('[data-row="one"]')).toBeNull();
  });
});

/** A pool queuing "one" and "two" until "one" is routed, each route a record of its own. */
function routing() {
  let routed = 0;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") {
      return json(200, {
        values: (routed === 0 ? ["one", "two"] : ["two"]).map((id) =>
          anItem(id),
        ),
      });
    }
    if (route === "POST /v1/items/one/route") {
      routed += 1;
      return json(200, {
        id: `r${routed}`,
        item: "one",
        at: new Date().toISOString(),
        state: "pending",
        until: new Date(Date.now() + 10_000).toISOString(),
        target: {
          kind: "destination",
          destination: "vault",
          capability: "create",
          arguments: {},
        },
      });
    }
    return json(200, { values: [] });
  });
}

const BY_HAND = {
  destination: "vault",
  capability: "create",
  arguments: {},
} as const;

test("an item routed again once its row has left is not drawn back on the queue", async () => {
  routing();
  render(Listed);
  await screen.findByText("one");

  await routeHere("one", BY_HAND);
  await screen.findByText(/Routing by/);
  firings.closed("r1");
  await vi.waitFor(() => {
    expect(document.querySelector('[data-row="one"]')).toBeNull();
  });

  // From the feed or its own page: not this queue's work.
  const again = routeHere("one", BY_HAND);
  await tick();
  expect(document.querySelector('[data-row="one"]')).toBeNull();
  await again;
  await tick();
  expect(firings.open.map((firing) => firing.record)).toEqual(["r2"]);
  expect(document.querySelector('[data-row="one"]')).toBeNull();
});

test("an item whose window closed while the queue was away is not drawn back when routed again", async () => {
  routing();
  const first = render(Listed);
  await screen.findByText("one");
  await routeHere("one", BY_HAND);
  await screen.findByText(/Routing by/);
  first.unmount();
  firings.closed("r1");

  render(Listed);
  await screen.findByText("two");
  await routeHere("one", BY_HAND);
  await tick();
  expect(firings.open.map((firing) => firing.record)).toEqual(["r2"]);
  expect(document.querySelector('[data-row="one"]')).toBeNull();
});

test("an item read for a route whose window has passed is not drawn when routed again", async () => {
  let answer = (): void => {};
  const reading = new Promise<void>((done) => (answer = done));
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") {
      await reading;
      return json(
        200,
        anItem("one", {
          routing: {
            records: 1,
            pending: 1,
            to: [{ kind: "destination", destination: "vault" }],
            templates: [],
          },
        }),
      );
    }
    if (route === "GET /v1/queue") {
      return json(200, { values: [anItem("two")] });
    }
    return json(200, { values: [] });
  });
  render(Listed);
  await screen.findByText("two");

  // Reopened after a reload, its window over before the item is read.
  firings.opened({
    record: "r1",
    item: "one",
    name: "Vault",
    until: Date.now() + 10_000,
  });
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/items/one");
  });
  firings.closed("r1");
  answer();
  await vi.waitFor(() => {
    expect(document.querySelector('[data-row="one"]')).toBeNull();
  });
  await new Promise((done) => setTimeout(done, 0));

  firings.opened({
    record: "r2",
    item: "one",
    name: "Vault",
    until: Date.now() + 10_000,
  });
  await tick();
  expect(document.querySelector('[data-row="one"]')).toBeNull();
});

test("a selected row routed again after its window keeps its row through the new one once let go", async () => {
  routing();
  render(Listed);
  await screen.findByText("one");
  await open(0);

  await routeHere("one", BY_HAND);
  firings.closed("r1");
  await tick();
  expect(document.querySelector('[data-row="one"]')).not.toBeNull();

  await routeHere("one", BY_HAND);
  await fireEvent.keyDown(window, { key: "Escape" });
  await tick();
  expect(document.querySelector('[data-row="one"]')).not.toBeNull();
  await screen.findByText(/Routing by/);
});

test("a held row drawn leaving is no longer tinted as selected", async () => {
  // jsdom animates nothing: an outro whose wait is over begins, and never ends.
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (_: unknown, timing: { duration: number }) => {
      const animation = { onfinish: null as (() => void) | null, cancel() {} };
      if (timing.duration === 0) queueMicrotask(() => animation.onfinish?.());
      return animation;
    },
  });
  document.documentElement.style.setProperty("--duration-long", "500ms");
  onTestFinished(() => {
    document.documentElement.style.removeProperty("--duration-long");
    Reflect.deleteProperty(Element.prototype, "animate");
  });
  routing();
  render(Listed);
  await screen.findByText("one");
  await open(0);
  await routeHere("one", BY_HAND);
  firings.closed("r1");
  await tick();

  await fireEvent.keyDown(window, { key: "j" });
  await tick();
  const leaving = document.querySelector('[data-row="one"]')!;
  const next = document.querySelector('[data-row="two"]')!;

  expect(leaving).not.toBeNull();
  expect(next.className).toContain("bg-picked");
  expect(leaving.className).not.toContain("bg-picked");
});

test("on a phone holding a row selects it, and says the hint no more", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  expect(screen.getByText("Hold a row to select several.")).toBeDefined();

  vi.useFakeTimers();
  const row = document.querySelector('[data-row="one"]')!;
  await fireEvent.pointerDown(row, { pointerType: "touch", clientX: 200 });
  await vi.advanceTimersByTimeAsync(600);
  await fireEvent.pointerUp(row, { pointerType: "touch", clientX: 200 });
  vi.useRealTimers();

  expect(await screen.findByText("1 selected")).toBeDefined();
  expect(screen.queryByText("Hold a row to select several.")).toBeNull();
});

test("on a phone holding an index line selects it, and a second hold adds to the selection", async () => {
  viewport(390);
  try {
    pool(queued("one", "two"));
    rememberView("index");
    render(Listed);
    await screen.findByText("one");

    vi.useFakeTimers();
    const hold = async (id: string) => {
      const line = document.querySelector(`[data-line="${id}"]`)!;
      await fireEvent.pointerDown(line, { pointerType: "touch", clientX: 200 });
      await vi.advanceTimersByTimeAsync(600);
      await fireEvent.pointerUp(line, { pointerType: "touch", clientX: 200 });
      await fireEvent.click(line, { detail: 1 });
    };
    await hold("one");
    await hold("two");
    vi.useRealTimers();

    expect(await screen.findByText("2 selected")).toBeDefined();
  } finally {
    vi.useRealTimers();
    viewport(1024);
  }
});

test.each([
  ["row", "data-row"],
  ["index line", "data-line"],
] as const)(
  "on a phone holding one %s marks it alone, not the row selected before",
  async (_, attribute) => {
    viewport(390);
    try {
      pool(queued("one", "two"));
      if (attribute === "data-line") rememberView("index");
      render(Listed);
      await screen.findByText("one");
      await fireEvent.keyDown(window, { key: "j" });

      vi.useFakeTimers();
      const held = document.querySelector(`[${attribute}="two"]`)!;
      await fireEvent.pointerDown(held, { pointerType: "touch", clientX: 200 });
      await vi.advanceTimersByTimeAsync(600);
      await fireEvent.pointerUp(held, { pointerType: "touch", clientX: 200 });
      vi.useRealTimers();

      expect(await screen.findByText("1 selected")).toBeDefined();
    } finally {
      vi.useRealTimers();
      viewport(1024);
    }
  },
);

test("a wide touch screen selects by holding a row, as a phone does", async () => {
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");

  vi.useFakeTimers();
  const row = document.querySelector('[data-row="one"]')!;
  await fireEvent.pointerDown(row, { pointerType: "touch", clientX: 200 });
  await vi.advanceTimersByTimeAsync(600);
  await fireEvent.pointerUp(row, { pointerType: "touch", clientX: 200 });
  vi.useRealTimers();

  expect(await screen.findByText(/1 selected/)).toBeDefined();
});

test("a delivery turned down after its window is said in red on the row it came back to", async () => {
  pool(queued("a", "b"));
  render(Listed);
  await screen.findByText("a");

  notices.raise({
    what: "Rejected by",
    subject: "Vault",
    why: "taken.md is already there, back in the queue",
    href: "/items/a",
    alarm: true,
  });

  const said = await screen.findByText(/taken\.md is already there/);
  expect(said.textContent).toBe("Rejected by Vault: taken.md is already there");
  expect(said.closest("p")?.className).toContain("text-danger");
  expect(screen.getAllByText(/Rejected by/)).toHaveLength(1);
});

test("a capture the pool refused is a row of the queue, kept on this device", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? json(422, { error: { code: "payload-invalid" } })
      : queued("a")(request),
  );
  render(Listed);
  await screen.findByText("a");

  await client.capture({ channel: "web-manual", text: "a thought refused" });
  await client.drain();

  const words = await screen.findByText("a thought refused");
  const row = words.closest("[data-refused]") as HTMLElement;
  expect(row.textContent).toContain("Refused by the pool");
  expect(row.textContent).toContain("Kept on this device only");

  // The only copy: Delete asks before it goes.
  await fireEvent.click(within(row).getByRole("button", { name: "Delete" }));
  expect(within(row).getByText("Delete it for good?")).toBeDefined();
});

test("when wide, a row under the pointer offers + tag, and taking a tag keeps the queue", async () => {
  pool(queued("one"));
  render(Listed);
  const words = await screen.findByText("one");
  const row = words.closest("[data-row]") as HTMLElement;

  expect(within(row).queryByRole("button", { name: "Add a tag" })).toBeNull();
  await fireEvent.pointerEnter(row);
  await fireEvent.mouseEnter(row);
  await fireEvent.click(
    await within(row).findByRole("button", { name: "Add a tag" }),
  );
  expect(went.to).toEqual([]);
});

test("when wide the circle on a row marks that row alone, not the one selected", async () => {
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  await open(0);

  const row = screen.getByText("two").closest("[data-row]") as HTMLElement;
  await fireEvent.pointerEnter(row);
  await fireEvent.mouseEnter(row);
  await fireEvent.click(
    await within(row).findByRole("button", { name: "Select" }),
  );

  expect(await screen.findByText("1 selected")).toBeDefined();
});

test("when wide a row holds its circle's room before the pointer reaches it, and offers it only under the pointer", async () => {
  pool(queued("one"));
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  const held = within(row).getByTitle("Select (Space)");
  expect(held.classList).toContain("invisible");
  expect(within(row).queryByRole("button", { name: "Select" })).toBeNull();

  await fireEvent.pointerEnter(row);
  const offered = await within(row).findByRole("button", { name: "Select" });
  expect(offered).toBe(held);
  expect(offered.classList).not.toContain("invisible");
});

test("when wide a click selects a row, and a click on the selected row opens its item", async () => {
  pool(queued("one", "two"));
  render(Listed);
  const words = await screen.findByText("one");

  await fireEvent.click(words);
  expect(went.to).toEqual([]);
  expect(stamps(true)).toHaveLength(1);

  await fireEvent.click(words);
  expect(went.to).toEqual(["/items/one"]);
  const row = words.closest("[data-row]") as HTMLElement;
  expect(row.hasAttribute("data-last-opened")).toBe(true);
  expect(
    (screen.getByText("two").closest("[data-row]") as HTMLElement).hasAttribute(
      "data-last-opened",
    ),
  ).toBe(false);
});

test("selecting takes the head, × lets go, and on a phone the + gives the foot to the batch", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  expect(screen.getByRole("link", { name: "Capture" })).toBeDefined();

  await fireEvent.click(stampOf("one"), { metaKey: true });

  expect(within(head()).getByText("1 selected")).toBeDefined();
  expect(within(head()).getByRole("button", { name: "All" })).toBeDefined();
  expect(screen.queryByRole("link", { name: "Capture" })).toBeNull();
  expect(
    within(screen.getByRole("toolbar", { name: "Selected" })).getByRole(
      "button",
      { name: "Route" },
    ),
  ).toBeDefined();

  await fireEvent.click(
    within(head()).getByRole("button", { name: "Clear the selection" }),
  );
  expect(screen.queryByText("1 selected")).toBeNull();
});

/**
 * A finger drawn unhurried across a row, from one x to another, through the
 * slop where the row has not yet decided to follow it.
 */
const swipe = (row: Element, from: number, to: number) =>
  drag(row, [from, from + Math.sign(to - from) * SLOP, to]);

const uncovered = (id: string, what: string) =>
  document
    .querySelector(`[data-row="${id}"]`)
    ?.parentElement?.querySelector(`[data-uncovered="${what}"]`) ?? null;

test("on a phone a row swiped left far enough opens the quick route, and a short one does not", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  const finger = await drag(row, [300, 300 - SLOP, 250], { lift: false });
  expect(uncovered("one", "route")?.textContent?.trim()).toBe("Route");
  await finger.lift();
  expect(quick.item).toBeUndefined();
  expect(uncovered("one", "route")).toBeNull();

  await swipe(row, 300, 200);
  expect(quick.item).toBe("one");
});

test("on a phone a queue row swiped right stands open on Manual and Discard, and a short swipe does not", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  await swipe(row, 100, 150);
  expect(uncovered("one", "by-hand")).toBeNull();

  await swipe(row, 100, 200);
  const shelf = uncovered("one", "by-hand")!;
  expect(
    within(shelf as HTMLElement).getByRole("button", { name: /Manual/ }),
  ).toBeDefined();

  await fireEvent.click(
    within(shelf as HTMLElement).getByRole("button", { name: /Discard/ }),
  );
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
  expect(notices.shown.at(-1)?.offer?.label).toBe("undo");
  expect(uncovered("one", "by-hand")).toBeNull();
});

const uncoveredLine = (id: string, what: string) =>
  document
    .querySelector(`[data-line="${id}"]`)
    ?.parentElement?.querySelector(`[data-uncovered="${what}"]`) ?? null;

test("on a phone an index line swipes left to the route without being selected, its mark an icon alone", async () => {
  viewport(390);
  pool(queued("one"));
  rememberView("index");
  render(Queue);
  await screen.findByText("one");
  const line = document.querySelector('[data-line="one"]')!;

  const finger = await drag(line, [300, 300 - SLOP, 250], { lift: false });
  const route = uncoveredLine("one", "route")!;
  expect(route.textContent?.trim()).toBe("");
  expect(route.querySelector("svg")).not.toBeNull();
  await finger.lift();
  expect(quick.item).toBeUndefined();

  await swipe(line, 300, 200);
  expect(quick.item).toBe("one");
  expect(stamps(true)).toHaveLength(0);
});

test("on a phone an index line swiped right stands open on Manual and Discard, by icon alone", async () => {
  viewport(390);
  pool(queued("one"));
  rememberView("index");
  render(Queue);
  await screen.findByText("one");
  const line = document.querySelector('[data-line="one"]')!;

  await swipe(line, 100, 200);
  const shelf = uncoveredLine("one", "by-hand") as HTMLElement;
  const manual = within(shelf).getByRole("button", { name: "Manual" });
  expect(manual.textContent?.trim()).toBe("");

  await fireEvent.click(within(shelf).getByRole("button", { name: "Discard" }));
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
  expect(uncoveredLine("one", "by-hand")).toBeNull();
});

test("when wide an index line does not swipe", async () => {
  pool(queued("one"));
  rememberView("index");
  render(Queue);
  await screen.findByText("one");
  const line = document.querySelector('[data-line="one"]')!;

  await swipe(line, 300, 200);
  await swipe(line, 100, 300);
  expect(quick.item).toBeUndefined();
  expect(uncoveredLine("one", "by-hand")).toBeNull();
});

test("on a phone a touch read as a scroll moves no row, however far it drifts sideways after", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;
  const touch = { pointerType: "touch" };

  await fireEvent.pointerDown(row, { ...touch, clientX: 100, clientY: 300 });
  await fireEvent.pointerMove(row, { ...touch, clientX: 104, clientY: 304 });
  expect((row as HTMLElement).style.translate).toBe("");
  await fireEvent.pointerMove(row, { ...touch, clientX: 112, clientY: 340 });
  await fireEvent.pointerMove(row, { ...touch, clientX: 220, clientY: 360 });
  expect((row as HTMLElement).style.translate).toBe("");
  expect(uncovered("one", "by-hand")).toBeNull();
  await fireEvent.pointerUp(row, { ...touch, clientX: 220, clientY: 360 });

  expect(uncovered("one", "by-hand")).toBeNull();
  expect(quick.item).toBeUndefined();
});

test("on a phone a row starts to follow the finger from where the swipe was told apart, without a jump", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]') as HTMLElement;

  const finger = await drag(row, [300, 300 - SLOP], { lift: false });
  expect(row.style.translate).toBe("");
  await finger.move(285);
  expect(row.style.translate).toBe("-5px 0");
  await finger.cancel();
});

test("on a phone a flick does what a full swipe would, and a slow short swipe does not", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  const one = document.querySelector('[data-row="one"]')!;
  const two = document.querySelector('[data-row="two"]')!;

  await drag(one, [100, 120, 150]);
  expect(uncovered("one", "by-hand")).toBeNull();

  await drag(one, [100, 120, 150], { every: 20 });
  expect(uncovered("one", "by-hand")).not.toBeNull();

  await drag(two, [300, 280, 250], { every: 20 });
  expect(quick.item).toBe("two");
  quick.close();

  // From a row standing open, a flick left only puts it back.
  await swipe(one, 100, 200);
  expect(uncovered("one", "by-hand")).not.toBeNull();
  await drag(one, [300, 280, 250], { every: 20 });
  expect(uncovered("one", "by-hand")).toBeNull();
  expect(quick.item).toBeUndefined();
});

test("a row standing open puts itself back on a tap, a scroll, or another row's swipe, and opens nothing", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  const one = document.querySelector('[data-row="one"]')!;
  const two = document.querySelector('[data-row="two"]')!;

  await swipe(one, 100, 200);
  await fireEvent.click(within(one as HTMLElement).getByText("one"));
  expect(uncovered("one", "by-hand")).toBeNull();
  expect(went.to).toEqual([]);

  await swipe(one, 100, 200);
  await fireEvent.scroll(window);
  expect(uncovered("one", "by-hand")).toBeNull();

  await swipe(one, 100, 200);
  await swipe(two, 100, 200);
  expect(uncovered("one", "by-hand")).toBeNull();
  expect(uncovered("two", "by-hand")).not.toBeNull();
});

test.each([false, true])(
  "when wide a hovered row offers Manual and Discard beside Route, selected: %s",
  async (selected) => {
    pool(queued("one", "two"));
    render(Listed);
    await screen.findByText("one");
    if (selected) await fireEvent.click(stampOf("one"));
    const row = screen.getByText("one").closest("[data-row]") as HTMLElement;

    await fireEvent.pointerEnter(row);
    for (const name of ["Route", "Manual", "Discard"]) {
      expect(within(row).getByRole("button", { name })).toBeDefined();
    }
    await fireEvent.click(within(row).getByRole("button", { name: "Manual" }));
    expect(quick.item).toBeUndefined();
    expect(row.querySelector("[data-selected]")).not.toBeNull();
    await markInPlace();
    await vi.waitFor(() => {
      expect(asked()).toContain("POST /v1/items/one/mark-processed");
    });
    expect(went.to).toEqual([]);
  },
);

test("when wide, a hovered row offers nothing beside its words while its Manual is open", async () => {
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  const row = screen.getByText("one").closest("[data-row]") as HTMLElement;

  await fireEvent.pointerEnter(row);
  await fireEvent.click(within(row).getByRole("button", { name: "Manual" }));
  expect(within(row).getByLabelText("Where it went")).toBeDefined();

  for (const name of ["Route", "Manual", "Discard", "Copy"]) {
    expect(within(row).queryByRole("button", { name })).toBeNull();
  }
});

test("on a phone a row's shelf opens the Manual sheet", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  await swipe(row, 100, 200);
  await fireEvent.click(
    within(uncovered("one", "by-hand") as HTMLElement).getByRole("button", {
      name: /Manual/,
    }),
  );

  expect(quick.item).toBe("one");
  expect(quick.mode.kind).toBe("manual");
  expect(screen.queryByLabelText("Where it went")).toBeNull();
});

test("when wide a key takes the hover from a row under a still pointer, until the pointer moves", async () => {
  pool(queued("one", "two", "three"));
  render(Listed);
  const row = (await screen.findByText("three")).closest(
    "[data-row]",
  ) as HTMLElement;
  const offered = () =>
    within(row).queryByRole("button", { name: "Route" }) !== null;

  await fireEvent.pointerOver(row, { screenX: 10, screenY: 10 });
  await fireEvent.pointerEnter(row, { screenX: 10, screenY: 10 });
  expect(row.className).toContain("bg-hover");
  expect(offered()).toBe(true);

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.pointerMove(row, { screenX: 10, screenY: 10 });
  expect(row.className).not.toContain("bg-hover");
  expect(row.className).not.toContain("bg-picked");
  expect(offered()).toBe(false);

  await fireEvent.pointerMove(row, { screenX: 12, screenY: 10 });
  expect(row.className).toContain("bg-hover");
  expect(offered()).toBe(true);
});

test("when wide a hovered row offers Copy, which takes its words", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  clipboard(writeText);
  pool(queued("one"));
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;

  await fireEvent.pointerEnter(row);
  await fireEvent.click(within(row).getByRole("button", { name: "Copy" }));

  await vi.waitFor(() => {
    expect(writeText).toHaveBeenCalledWith("one");
  });
  expect(went.to).toEqual([]);
});

test("the row last opened is tinted faintly, and not as a selection is", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  const words = await screen.findByText("one");

  await fireEvent.click(words);
  await fireEvent.click(words);
  // Opened, the queue is left; the selection does not outlive it.
  await fireEvent.keyDown(window, { key: "Escape" });

  const row = words.closest("[data-row]") as HTMLElement;
  expect(row.className).not.toContain("bg-picked");
  expect(row.className).toContain("bg-hover");
});

test("the row last opened is no longer marked once another row is selected", async () => {
  pool(queued("one", "two"));
  render(Listed);
  const one = await screen.findByText("one");
  const row = one.closest("[data-row]") as HTMLElement;

  await fireEvent.click(one);
  await fireEvent.click(one);
  expect(went.to).toEqual(["/items/one"]);
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(row.className).toContain("bg-hover");

  await fireEvent.click(screen.getByText("two"));

  expect(row.hasAttribute("data-last-opened")).toBe(false);
  expect(row.className).not.toContain("bg-hover");
});

test("on a phone a tap selects a row and offers its +, and a tap on the selected row opens it", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  const one = await screen.findByText("one");
  expect(screen.queryByRole("button", { name: "Add a tag" })).toBeNull();

  await fireEvent.click(one);

  expect(went.to).toEqual([]);
  expect(
    screen.getByRole("button", { name: "Add a tag" }).closest("[data-row]"),
  ).toBe(document.querySelector('[data-row="one"]'));

  await fireEvent.click(one);

  expect(went.to).toEqual(["/items/one"]);
});

test("on a phone the + stands on the side of the hand chosen, and nothing else moves", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const plus = () => screen.getByRole("link", { name: "Capture" });
  expect(plus().className).toContain("right-4");

  handedness.choose("left");
  await tick();

  expect(plus().className).toContain("left-4");
  expect(plus().className).not.toContain("right-4");
  handedness.choose("right");
});

test("a swipe cancelled midway leaves the row where it was", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  await fireEvent.pointerDown(row, { pointerType: "touch", clientX: 100 });
  await fireEvent.pointerMove(row, { pointerType: "touch", clientX: 220 });
  await fireEvent.pointerCancel(row, { pointerType: "touch" });

  expect(uncovered("one", "by-hand")).toBeNull();
  expect((row as HTMLElement).style.translate).toBe("");
});

test("what a swipe left uncovers turns to ink once letting go would open the route", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  const finger = await drag(row, [300, 300 - SLOP, 250], { lift: false });
  expect(uncovered("one", "route")?.className).not.toContain("bg-ink");
  await finger.move(200);
  expect(uncovered("one", "route")?.className).toContain("bg-ink");
  await finger.cancel();
});

test("from a row standing open, a long drag left only puts it back", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  const row = document.querySelector('[data-row="one"]')!;

  await swipe(row, 100, 200);
  await swipe(row, 340, 40);

  expect(uncovered("one", "by-hand")).toBeNull();
  expect(quick.item).toBeUndefined();
});

test("a tap on another row while one stands open puts that one back, and opens nothing", async () => {
  viewport(390);
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  const one = document.querySelector('[data-row="one"]')!;
  const two = document.querySelector('[data-row="two"]')!;

  await swipe(one, 100, 200);
  await fireEvent.pointerDown(two, { pointerType: "touch", clientX: 100 });
  await fireEvent.pointerUp(two, { pointerType: "touch", clientX: 100 });
  await fireEvent.click(within(two as HTMLElement).getByText("two"));

  expect(uncovered("one", "by-hand")).toBeNull();
  expect(went.to).toEqual([]);

  // From there a tap is a tap: it selects, and the next opens.
  for (let tap = 0; tap < 2; tap++) {
    await fireEvent.pointerDown(two, { pointerType: "touch", clientX: 100 });
    await fireEvent.pointerUp(two, { pointerType: "touch", clientX: 100 });
    await fireEvent.click(within(two as HTMLElement).getByText("two"));
  }
  expect(went.to).toEqual(["/items/two"]);
});

test("holding a row standing open selects it, and it does not stand open again when selecting ends", async () => {
  vi.useFakeTimers();
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await vi.waitFor(() => screen.getByText("one"));
  const row = document.querySelector('[data-row="one"]')!;

  await swipe(row, 100, 200);
  await fireEvent.pointerDown(row, { pointerType: "touch", clientX: 300 });
  await vi.advanceTimersByTimeAsync(600);
  await fireEvent.pointerUp(row, { pointerType: "touch", clientX: 300 });
  vi.useRealTimers();
  expect(screen.getByText("1 selected")).toBeDefined();

  await fireEvent.keyDown(window, { key: "Escape" });
  await vi.waitFor(() => {
    expect(screen.queryByText("1 selected")).toBeNull();
  });
  expect(uncovered("one", "by-hand")).toBeNull();
});

test("a row left standing open is not found open on coming back", async () => {
  viewport(390);
  pool(queued("one"));
  const first = render(Listed);
  await screen.findByText("one");
  await swipe(document.querySelector('[data-row="one"]')!, 100, 200);

  first.unmount();
  render(Listed);
  await screen.findByText("one");

  expect(uncovered("one", "by-hand")).toBeNull();
});

test("on a phone a press held inside a sheet opened from a row does not select the row", async () => {
  vi.useFakeTimers();
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await vi.waitFor(() => screen.getByText("one"));
  const sheet = document.createElement("dialog");
  document.querySelector('[data-row="one"] [data-body]')!.append(sheet);

  await fireEvent.pointerDown(sheet, { pointerType: "touch", clientX: 200 });
  await vi.advanceTimersByTimeAsync(600);
  await fireEvent.pointerUp(sheet, { pointerType: "touch", clientX: 200 });
  vi.useRealTimers();

  expect(screen.queryByText("1 selected")).toBeNull();
  sheet.remove();
});

test("when wide a hovered row's buttons are its own, whichever row is selected", async () => {
  pool(queued("one", "two"));
  render(Listed);
  const row = (await screen.findByText("two")).closest(
    "[data-row]",
  ) as HTMLElement;
  await open(0);

  await fireEvent.pointerEnter(row);
  await fireEvent.click(within(row).getByRole("button", { name: "Discard" }));

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/two/archive");
  });
  expect(asked()).not.toContain("POST /v1/items/one/archive");
});

test("when wide a hovered row greys the button of a command it refuses, saying why", async () => {
  pool(queued("one"));
  render(Listed);
  const row = (await screen.findByText("one")).closest(
    "[data-row]",
  ) as HTMLElement;
  online(false);

  await fireEvent.pointerEnter(row);

  const manual = await within(row).findByTitle("pool out of reach");
  expect((manual as HTMLButtonElement).disabled).toBe(true);
});

test("what becomes of a refused capture is picked by command, and Delete asks on its row", async () => {
  const wrote = clipboard();
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? json(422, { error: { code: "payload-invalid" } })
      : queued("a")(request),
  );
  render(Listed);
  await screen.findByText("a");
  expect(choicesOf("delete-refused")).toEqual([]);
  expect(choicesOf("order").map((one) => one.label)).toEqual([
    "Oldest first",
    "Newest first",
  ]);

  await client.capture({ channel: "web-manual", text: "a thought refused" });
  await client.capture({ channel: "web-manual", text: "another" });
  await client.drain();
  await screen.findByText("another");

  await picking("copy-refused", "another");
  expect(wrote).toHaveBeenCalledWith("another");

  await picking("delete-refused", "a thought refused");
  const row = screen
    .getByText("a thought refused")
    .closest("[data-refused]") as HTMLElement;
  const keep = await within(row).findByRole("button", { name: "Keep" });
  expect(document.activeElement).toBe(keep);
  expect(screen.getAllByText("Delete it for good?")).toHaveLength(1);
  expect(choicesOf("delete-refused")).toHaveLength(2);

  await picking("edit-refused", "another");
  await vi.waitFor(() => expect(went.to).toEqual(["/capture"]));
  expect(choicesOf("edit-refused")).toHaveLength(1);
});
