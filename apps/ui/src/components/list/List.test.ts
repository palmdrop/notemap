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
import { clipboard, keyboard, online, viewport } from "$testing/dom";
import { registering, said } from "$testing/highlights";
import { arriving } from "$lib/list/arrival";
import { dayOf } from "$lib/time/stamp";
import type { CommandId } from "$lib/command/catalogue";
import { commandOf } from "$lib/command/stack.svelte";
import { editOnOpen } from "$lib/item/edit-on-open.svelte";
import { notices } from "$lib/status/notices.svelte";
import { remember, rememberKey } from "$lib/list/order";
import { forgetSecondTap } from "$lib/input/pick";
import { quick } from "$lib/routing/quicking.svelte";
import { NO_MORE_OFFLINE } from "$lib/status/said";
import { underWay } from "$lib/frame/under-way.svelte";
import { remember as rememberView } from "$lib/list/view";
import { PAGE } from "@notemap/client";
import Listed from "./List.fixture.svelte";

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

/** Leaving the surface needs a router, and there is none outside the app. */
const went = vi.hoisted(() => ({ to: [] as string[] }));

/** Shallow routing needs a router, and there is none outside the app. */
const replaced = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("$app/navigation", () => ({
  goto: (url: string) => {
    went.to.push(url);
    return new Promise(() => undefined);
  },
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
  editOnOpen.forget();
  forgetSecondTap();
  quick.close();
  notices.clear();
  went.to = [];
  replaced.urls = [];
  at.path = "/";
  localStorage.clear();
  vi.useRealTimers();
});

/** The day after the fixtures' last, so each of their days is a heading of its own. */
function inTheFixturesWeek() {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 8, 14, 12));
}

function queued(...ids: string[]) {
  return holding(...ids.map((id) => anItem(id)));
}

function holding(...items: ReturnType<typeof anItem>[]) {
  return (request: Request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: items })
      : json(200, { values: [] });
}

function held(...values: Record<string, unknown>[]) {
  return (request: Request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, { values })
      : json(200, { values: [] });
}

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

/** A row's own stamp, found by the words it holds. */
function stampOf(said: string) {
  const row = screen.getByText(said).closest("[data-row]") as HTMLElement;
  return within(row).getByRole("button", { name: /^\d{4}-\d{2}-\d{2}/ });
}

/** The row drawn for an item, found by the words it holds wherever else they are said. */
function heldRow(said: string): HTMLElement {
  return screen
    .getAllByText(said)
    .map((one) => one.closest("[data-row]"))
    .find((one) => one !== null) as HTMLElement;
}

/** What the selected row offers: the keys' commands, there being no strip. */
const offered = (id: CommandId) => commandOf(id);

async function run(id: CommandId) {
  const command = offered(id);
  if (command !== undefined && "run" in command) await command.run();
  await tick();
}

/** Discarding is the quick tier: it acts from the row, at once. */
async function discard() {
  await run("discard");
}

/** Where the person had scrolled to and come to rest, as the browser would report it. */
async function scrolledTo(at: number) {
  Object.defineProperty(window, "scrollY", { configurable: true, value: at });
  await fireEvent.scroll(window);
  return fireEvent(window, new Event("scrollend"));
}

/** The list head, drawn only while rows are selected; the page stands in for it otherwise. */
const head = () =>
  (document.querySelector("[data-head]") as HTMLElement | null) ??
  document.body;

/** Local, so the day each capture falls on is the day the shell draws it under. */
const on = (day: number, hour: number, minute = 0) =>
  new Date(2026, 8, day, hour, minute).toISOString();

function overDays() {
  return holding(
    anItem("one", { createdAt: on(12, 8, 14) }),
    anItem("two", {
      createdAt: on(12, 11, 40),
      tags: [
        { name: "design", by: { kind: "person" }, addedAt: on(12, 11, 40) },
      ],
    }),
    anItem("three", { createdAt: on(13, 7, 2) }),
  );
}

/** The row's own tracks, which the first row of a day lifts onto the heading's rule. */
const rowOf = (words: string) => screen.getByText(words).closest("[data-row]")!;

const LATER = "2026-08-19T10:00:00.000Z";

/** A second page of the feed whose answer waits until the test lets it go. */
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

test.each([
  ["queue", "newest-first"],
  ["feed", "oldest-first"],
] as const)(
  "the %s reads from the end the reader last chose, %s, not the one it defaults to",
  async (surface, order) => {
    remember(surface, order);
    const transport = pool(
      surface === "queue" ? queued("one") : held(anItem("one")),
    );

    render(Listed, { props: { surface } });
    await screen.findByText("one");

    const read = transport.sent.find(
      (request) => routeOf(request) === `GET /v1/${surface}`,
    );
    expect(new URL(read!.url).searchParams.get("order")).toBe(order);
  },
);

test("puts the view back where the person left it, and reads the queue again", async () => {
  pool(queued("one"));

  render(Listed);
  await screen.findByText("one");
  await scrolledTo(240);

  cleanup();
  arriving("popstate");
  render(Listed);

  await vi.waitFor(() => {
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 240 });
  });
  // The place is the shell's own and costs nothing. The rows are not: what the
  // queue holds changes while the reader is elsewhere, so arriving is a read.
  expect(asked()).toEqual(["GET /v1/queue", "GET /v1/queue"]);
});

test("comes to the queue at the top", async () => {
  pool(queued("one"));

  render(Listed);
  await screen.findByText("one");
  await scrolledTo(240);

  cleanup();
  render(Listed);
  await screen.findByText("one");

  await vi.waitFor(() => {
    expect(asked()).toEqual(["GET /v1/queue", "GET /v1/queue"]);
  });
  expect(window.scrollTo).not.toHaveBeenCalledWith({ top: 240 });
});

test("offers no page it cannot fetch while the pool is out of reach", async () => {
  const transport = pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: [anItem("one")], next: "/v1/queue?after=one" })
      : json(200, { values: [] }),
  );

  render(Listed);
  expect(
    await screen.findByRole("button", { name: "Load more" }),
  ).toBeDefined();

  transport.unreachable(true);
  await client.loadQueue();

  expect(await screen.findByText(NO_MORE_OFFLINE)).toBeDefined();
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
});

test("says nothing in the foot of a queue read to the end", async () => {
  pool(queued("one"));

  render(Listed);
  await screen.findByText("one");
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

  // There is no next page to be denied, so being out of reach costs nothing.
  online(false);
  await tick();
  expect(screen.queryByText(NO_MORE_OFFLINE)).toBeNull();
});

test("draws the read the pool refused", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(400, { error: { code: "bad-position" } })
      : json(200, { values: [] }),
  );

  render(Listed);

  expect(
    await screen.findByText("the app lost its place in the list; reload"),
  ).toBeDefined();
  expect(screen.getAllByText("queue")).toHaveLength(1);
});

/** A processed item is seen on the feed; the corner holds the way back. */
/** The decision can be looked at, and taken back from the row, after it is made. */
test("a discarded row stays where it stood while it is selected, and leaves when the selection does", async () => {
  let queued = [anItem("one"), anItem("two")];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/one/archive") {
      queued = queued.filter((item) => item.id !== "one");
      return json(204, undefined);
    }
    return json(200, { values: [] });
  });

  const { container } = render(Listed);
  await screen.findByText("one");
  await open(0);

  await discard();

  await vi.waitFor(() => {
    expect(screen.getByText("Discarded")).toBeDefined();
  });
  expect(screen.getByText("one")).toBeDefined();
  expect(offered("undiscard")).toBeDefined();
  expect(container.querySelectorAll("[data-selected]")).toHaveLength(2);
  expect(notices.shown.at(-1)?.offer?.label).toBe("undo");

  await fireEvent.keyDown(window, { key: "Escape" });
  await vi.waitFor(() => {
    expect(screen.queryByText("one")).toBeNull();
  });
  expect(screen.getByText("two")).toBeDefined();
});

test("a held row marked manual says so where it stands", async () => {
  const record = {
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    state: "delivered",
    target: { kind: "user" },
  };
  let queued = [anItem("one")];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/one/mark-processed") {
      queued = [];
      return json(200, record);
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [record] });
    }
    return json(200, { values: [] });
  });

  render(Listed);
  await screen.findByText("one");
  await open(0);
  await run("manual");
  const row = heldRow("one");
  expect(within(row).getByLabelText("Where it went")).toBeDefined();
  expect(quick.item).toBeUndefined();
  await markInPlace();

  await vi.waitFor(() => {
    expect(within(row).queryByLabelText("Where it went")).toBeNull();
  });
  expect(await within(row).findByText("Manual")).toBeDefined();
  expect(
    await within(row).findByRole("button", { name: "Undo" }),
  ).toBeDefined();
  expect(within(row).queryByLabelText("Where it went")).toBeNull();
});

test("a held row marked to words of its own says them, then the note, and not Manual", async () => {
  let record: Record<string, unknown> = {};
  let queued = [anItem("one")];
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/one/mark-processed") {
      queued = [];
      record = {
        id: "r",
        item: "one",
        at: "2026-09-03T10:00:00.000Z",
        state: "delivered",
        target: { kind: "user", ...(await request.json()) },
      };
      return json(200, record);
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [record] });
    }
    return json(200, { values: [] });
  });

  render(Listed);
  await screen.findByText("one");
  await open(0);
  await run("manual");
  await markInPlace("Apple Notes", "the long one");

  const row = heldRow("one");
  await vi.waitFor(() => {
    expect(within(row).queryByLabelText("Where it went")).toBeNull();
  });
  expect(await within(row).findByText("Apple Notes")).toBeDefined();
  expect(await within(row).findByText("the long one")).toBeDefined();
  expect(within(row).queryByText("Manual")).toBeNull();
  expect(
    await within(row).findByRole("button", { name: "Undo" }),
  ).toBeDefined();
});

test("when wide, esc in Manual's fields closes them and the row stays selected, and a second esc lets it go", async () => {
  pool(queued("one", "two"));
  const { container } = render(Listed);
  await screen.findByText("one");
  await open(0);
  await run("manual");

  const line = within(heldRow("one")).getByLabelText("Where it went");
  await vi.waitFor(() => expect(document.activeElement).toBe(line));
  await fireEvent.keyDown(line, { key: "Escape" });
  expect(screen.queryByLabelText("Where it went")).toBeNull();
  expect(
    heldRow("one").parentElement?.querySelector("[data-selected]"),
  ).not.toBeNull();
  expect(asked()).not.toContain("POST /v1/items/one/mark-processed");

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(container.querySelector("[data-selected]")).toBeNull();
});

test("when wide, Manual's fields close as the row loses the selection", async () => {
  pool(queued("one", "two"));
  render(Listed);
  await screen.findByText("one");
  await open(0);
  await run("manual");
  expect(within(heldRow("one")).getByLabelText("Where it went")).toBeDefined();

  await fireEvent.click(stampOf("two"));
  expect(screen.queryByLabelText("Where it went")).toBeNull();
});

test("on a phone, m opens the Manual sheet and nothing in the row", async () => {
  viewport(390);
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  await open(0);
  await run("manual");

  expect(quick.item).toBe("one");
  expect(quick.mode.kind).toBe("manual");
  expect(within(heldRow("one")).queryByLabelText("Where it went")).toBeNull();
});

test("when wide, m on the selected index line opens Manual's fields in its whole row", async () => {
  pool(queued("one", "two"));
  rememberView("index");
  render(Listed);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });

  await fireEvent.keyDown(window, { key: "m" });

  expect(within(heldRow("one")).getByLabelText("Where it went")).toBeDefined();
  expect(quick.item).toBeUndefined();
});

test("walking off a held row leaves it behind", async () => {
  let queued = [anItem("one"), anItem("two")];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/one/archive") {
      queued = queued.filter((item) => item.id !== "one");
      return json(204, undefined);
    }
    return json(200, { values: [] });
  });

  const { container } = render(Listed);
  await screen.findByText("one");
  await open(0);
  await discard();
  await screen.findByText("Discarded");

  await fireEvent.keyDown(window, { key: "j" });
  await vi.waitFor(() => {
    expect(screen.queryByText("one")).toBeNull();
  });
  const boxed = container.querySelectorAll("[data-selected]");
  expect(boxed).toHaveLength(2);
  expect(boxed[1]?.textContent).toContain("two");
});

test("when wide a double click goes nowhere, and leaves the row selected", async () => {
  pool(queued("one"));

  render(Listed);
  const body = await screen.findByText("one");

  await fireEvent.click(body, { detail: 1 });
  await fireEvent.click(body, { detail: 2 });
  await fireEvent.dblClick(body);

  expect(quick.item).toBeUndefined();
  expect(went.to).toEqual([]);
  expect(editOnOpen.id).toBeUndefined();
  expect(stamps(true)).toHaveLength(1);
});

/** The box is the selection, and the actions are its foot. */
test("draws the box around the selected row and nowhere else", async () => {
  pool(queued("one", "two"));

  const { container } = render(Listed);
  await screen.findByText("one");
  // The capture box answers `data-selected` too, and has its own test.
  const boxed = () => container.querySelectorAll("[data-selected]:not(form)");

  expect(boxed()).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Add a tag" })).toBeNull();

  await open(0);
  expect(boxed()).toHaveLength(2);
  expect(screen.getAllByRole("button", { name: "Add a tag" })).toHaveLength(1);
  expect(offered("discard")).toBeDefined();
});

/** A selected row's actions are the keys' and the hover's Route: no strip under it. */
test("draws no strip of actions under the selected row", async () => {
  pool(queued("one", "two"));

  const { container } = render(Listed);
  await screen.findByText("one");

  await open(0);
  expect(container.querySelectorAll("[data-foot]")).toHaveLength(0);
  expect(screen.queryByRole("button", { name: "Discard" })).toBeNull();
  expect(offered("discard")).toBeDefined();
});

test("j past the last row held reads the next page and steps into it", async () => {
  pool((request) => {
    if (routeOf(request) !== "GET /v1/queue") return json(200, { values: [] });
    return new URL(request.url).searchParams.has("after")
      ? json(200, { values: [anItem("two", { createdAt: LATER })] })
      : json(200, { values: [anItem("one")], next: "/v1/queue?after=one" });
  });

  render(Listed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  await screen.findByText("two");

  await vi.waitFor(() => {
    expect(stamps(true)[0]?.textContent).toContain(dayOf(LATER));
  });
});

test("brings the whole row walked to into view, its foot and all", async () => {
  pool(queued("one", "two"));
  const scrolled = vi.mocked(Element.prototype.scrollIntoView);
  scrolled.mockClear();

  render(Listed);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "j" });

  await vi.waitFor(() => {
    expect(scrolled.mock.contexts.at(-1)).toHaveProperty("dataset.row", "one");
  });
});

test("walks the rows with j and k, and acts on the one selected", async () => {
  pool(queued("one", "two"));

  render(Listed);
  await screen.findByText("one");

  const selected = () => stamps(true).length;

  await fireEvent.keyDown(window, { key: "j" });
  expect(selected()).toBe(1);
  expect(stamps(true)[0]?.textContent).toContain(
    dayOf(anItem("one").createdAt),
  );

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "k" });
  expect(selected()).toBe(1);

  await fireEvent.keyDown(window, { key: "t" });
  expect(screen.getByLabelText("Add a tag")).toBeDefined();

  // A key pressed while writing is the field's.
  await fireEvent.keyDown(screen.getByLabelText("Add a tag"), { key: "D" });
  expect(asked()).not.toContain("POST /v1/items/one/archive");

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(selected()).toBe(0);

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "D" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/archive");
  });
});

test("enter selects, and enter on a selected row opens process", async () => {
  pool(queued("one"));

  render(Listed);
  await screen.findByText("one");

  // Out of the capture box, which is selected when the queue is drawn.
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Enter" });
  expect(stamps(true)).toHaveLength(1);
  expect(went.to).toEqual([]);

  await fireEvent.keyDown(window, { key: "Enter" });
  expect(quick.item).toBe("one");
});

/** A decision takes the row away; the selection stays where the hand is. */
test("a decision, then j, then the same decision walks the list", async () => {
  let queued = [anItem("one"), anItem("two"), anItem("three")];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: queued });
    if (route === "POST /v1/items/two/archive") {
      queued = queued.filter((item) => item.id !== "two");
      return json(204, undefined);
    }
    return json(200, { values: [] });
  });

  const { container } = render(Listed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "D" });
  await screen.findByText("Discarded");

  await fireEvent.keyDown(window, { key: "j" });
  await vi.waitFor(() => {
    expect(screen.queryByText("two")).toBeNull();
  });
  const boxed = container.querySelectorAll("[data-selected]");
  expect(boxed).toHaveLength(2);
  expect(boxed[1]?.textContent).toContain("three");

  await fireEvent.keyDown(window, { key: "D" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/three/archive");
  });
});

/** The index is one line per item, for scanning; the timeline is for reading. */
test("draws the index on request, keeps it on the URL, and reads it back on arrival", async () => {
  inTheFixturesWeek();
  pool((request: Request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, {
          values: [
            anItem("one", { createdAt: "2026-09-12T08:14:00.000Z" }),
            anItem("two", { createdAt: "2026-09-12T11:40:00.000Z" }),
            anItem("three", { createdAt: "2026-09-13T07:02:00.000Z" }),
          ],
        })
      : json(200, { values: [] }),
  );

  const { container } = render(Listed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "f" });
  await fireEvent.click(await screen.findByRole("radio", { name: "Index" }));
  await fireEvent.click(screen.getByRole("button", { name: /^Show/ }));

  expect(replaced.urls).toEqual(["http://localhost/?view=index"]);
  expect(localStorage.getItem("notemap:view")).toBe("index");

  // Read by day, as the rows are.
  expect(container.querySelectorAll("[data-heading]").length).toBeGreaterThan(
    0,
  );

  cleanup();
  rememberView("index");
  render(Listed);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "f" });
  expect(
    (await screen.findByRole("radio", { name: "Index" })).getAttribute(
      "aria-checked",
    ),
  ).toBe("true");
});

test("v turns the list to the other view, and back", async () => {
  pool(queued("one"));

  const { container } = render(Listed);
  await screen.findByText("one");
  await fireEvent.keyDown(window, { key: "Escape" });

  await fireEvent.keyDown(window, { key: "v" });
  expect(replaced.urls.at(-1)).toBe("http://localhost/?view=index");
  expect(container.querySelector("[data-rail]")).toBeNull();

  await fireEvent.keyDown(window, { key: "v" });
  expect(replaced.urls.at(-1)).toBe("http://localhost/");
  expect(container.querySelector("[data-rail]")).not.toBeNull();
});

/** The stamp is a button of its own, and a click on it must not reach the line as a second one. */
test("an index line is selected from its stamp as from anywhere else on it", async () => {
  pool(queued("one"));
  rememberView("index");

  const { container } = render(Listed);
  await screen.findByText("one");

  await fireEvent.click(stamps(false)[0]!);
  expect(container.querySelector("[data-rail][data-selected]")).not.toBeNull();

  // Selected, the line is the whole row, and a click on it opens the item beside.
  await fireEvent.click(container.querySelector("[data-row] [data-body]")!);
  expect(went.to).toEqual(["/items/one"]);
});

/** Selected, an index line is the row the timeline draws, and does what it does. */
test("the selected index line opens into the whole row, actions and all", async () => {
  pool(queued("one", "two"));
  rememberView("index");

  const { container } = render(Listed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "j" });
  expect(container.querySelectorAll("[data-row]")).toHaveLength(1);
  expect(container.querySelector("[data-row]")?.textContent).toContain("one");
  expect(offered("discard")).toBeDefined();

  await fireEvent.keyDown(window, { key: "e" });
  expect(await screen.findByLabelText("What it says")).toBeTruthy();
  await fireEvent.keyDown(window, { key: "Escape" });

  await fireEvent.keyDown(window, { key: "j" });
  expect(container.querySelector("[data-row]")?.textContent).toContain("two");
  expect(screen.getByText("one").closest("[data-row]")).toBeNull();

  await fireEvent.keyDown(window, { key: "Enter" });
  expect(quick.item).toBe("two");
});

/** Shift is the guard on the one decision that sends an item away. */
test("a bare d discards nothing, and e opens the row for editing", async () => {
  pool(queued("one"));

  render(Listed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "d" });
  await tick();
  expect(asked()).not.toContain("POST /v1/items/one/archive");

  await fireEvent.keyDown(window, { key: "e" });
  expect(await screen.findByLabelText("What it says")).toBeTruthy();
});

test("reads by day on a narrow screen: a heading per day, the time alone on the row", async () => {
  inTheFixturesWeek();
  viewport(390);
  pool(overDays());

  const { container } = render(Listed);
  await screen.findByText("three");

  const days = [...container.querySelectorAll("[data-heading]")];
  expect(
    days.map((day) => day.textContent?.replace(/\s+/g, " ").trim()),
  ).toEqual(["saturday 2026-09-12 2", "yesterday 2026-09-13 1"]);
  expect(screen.getByText("08:14")).toBeDefined();
  expect(
    screen.queryByText("2026-09-12", { selector: "button *:not(.sr-only)" }),
  ).toBeNull();
  expect(
    screen.getByRole("button", { name: "2026-09-12 08:14" }),
  ).toBeDefined();

  expect(rowOf("one").hasAttribute("data-opens")).toBe(true);
  expect(rowOf("two").hasAttribute("data-opens")).toBe(false);
  expect(rowOf("three").hasAttribute("data-opens")).toBe(true);

  // A row walked to clears the heading held over it.
  expect(screen.getByText("08:14").closest("[data-headed]")).not.toBeNull();

  // The rail holds the time alone; the tags follow the capture in the body.
  const tag = screen.getByText("design");
  expect(tag.closest("[data-body]")).not.toBeNull();
  expect(
    screen.getByText("two").compareDocumentPosition(tag) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test.each(["timeline", "index"] as const)(
  "by day, the %s's first heading shares the list head's line, and no other does",
  async (view) => {
    inTheFixturesWeek();
    viewport(390);
    rememberView(view);
    pool(overDays());

    const { container } = render(Listed);
    await screen.findByText("three");

    const days = [...container.querySelectorAll("[data-heading]")];
    expect(days.map((day) => day.hasAttribute("data-leads"))).toEqual([
      true,
      false,
    ]);
  },
);

test("reads by day at every width, the tags with the words", async () => {
  inTheFixturesWeek();
  pool(overDays());

  const { container } = render(Listed);
  await screen.findByText("three");
  expect(container.querySelectorAll("[data-heading]")).toHaveLength(2);
  expect(screen.getByText("design").closest("[data-body]")).not.toBeNull();
  const counts = [...container.querySelectorAll("[data-heading]")].map(
    (day) => day.lastElementChild?.textContent,
  );
  expect(counts).toEqual(["2", "1"]);
});

test("walks across a heading, and a day's heading leaves with its last row", async () => {
  inTheFixturesWeek();
  viewport(390);
  let items = [
    anItem("one", { createdAt: on(12, 8, 14) }),
    anItem("three", { createdAt: on(13, 7, 2) }),
  ];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue") return json(200, { values: items });
    if (route === "POST /v1/items/one/archive") {
      const [one] = items;
      items = items.filter((item) => item.id !== "one");
      return json(200, { ...one, archived: { archivedAt: on(13, 9) } });
    }
    return json(200, { values: [] });
  });

  const { container } = render(Listed);
  await screen.findByText("three");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  expect(
    screen.getByRole("button", { name: "2026-09-13 07:02", expanded: true }),
  ).toBeDefined();

  await fireEvent.keyDown(window, { key: "k" });
  await fireEvent.keyDown(window, { key: "D" });
  await screen.findByText("Discarded");
  // Held where it stood, its heading with it, until the selection leaves.
  expect(container.querySelectorAll("[data-heading]")).toHaveLength(2);

  await fireEvent.keyDown(window, { key: "Escape" });
  await vi.waitFor(() => {
    expect(container.querySelectorAll("[data-heading]")).toHaveLength(1);
  });
});

test("the index reads by day too: headings, and the time alone", async () => {
  inTheFixturesWeek();
  viewport(390);
  rememberView("index");
  pool(overDays());

  const { container } = render(Listed);
  await screen.findByText("three");

  expect(container.querySelectorAll("[data-heading]")).toHaveLength(2);
  expect(
    screen
      .getByRole("button", { name: "2026-09-13 07:02" })
      .querySelector("time")?.textContent,
  ).toBe("07:02");
});

test.each(["timeline", "index"] as const)(
  "past a week, the %s heads a month once, and each row under it says its day",
  async (view) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 8, 30, 12));
    viewport(390);
    rememberView(view);
    pool(overDays());

    const { container } = render(Listed);
    await screen.findByText("three");

    expect(
      [...container.querySelectorAll("[data-heading]")].map((heading) =>
        heading.textContent?.replace(/\s+/g, " ").trim(),
      ),
    ).toEqual(["september 3"]);
    expect(screen.getAllByText("Sep 12")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "2026-09-13 07:02" }).textContent,
    ).toContain("Sep 13");
  },
);

test.each(["timeline", "index"] as const)(
  "at midnight, the %s moves a day a week old under its month, with no reload",
  async (view) => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date(2026, 8, 19, 23, 59, 30));
    viewport(390);
    rememberView(view);
    pool(overDays());

    const { container } = render(Listed);
    await screen.findByText("three");
    const bands = () =>
      [...container.querySelectorAll("[data-heading]")].map((heading) =>
        heading.textContent?.replace(/\s+/g, " ").trim(),
      );
    expect(bands()).toEqual(["september 2", "sunday 2026-09-13 1"]);

    vi.advanceTimersByTime(60_000);

    await vi.waitFor(() => {
      expect(bands()).toEqual(["september 3"]);
    });
    expect(
      screen.getByRole("button", { name: "2026-09-13 07:02" }).textContent,
    ).toContain("Sep 13");
  },
);

test("a click with mod held marks rows, and esc lets go of them all", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");

  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("three"), { metaKey: true });

  expect(within(head()).getByText("2 selected")).toBeDefined();
  expect(document.querySelectorAll("[data-marked]")).toHaveLength(2);

  // In the mode a plain click marks too, rather than starting over.
  await fireEvent.click(stampOf("two"));
  expect(within(head()).getByText("3 selected")).toBeDefined();

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(within(head()).queryByText(/selected/)).toBeNull();
  expect(document.querySelectorAll("[data-marked]")).toHaveLength(0);
});

test("space marks the selected row, and J marks on down the list", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: " " });
  expect(within(head()).getByText("1 selected")).toBeDefined();

  await fireEvent.keyDown(window, { key: "J" });
  await vi.waitFor(() => {
    expect(within(head()).getByText("2 selected")).toBeDefined();
  });
});

test("r on the selected row opens its quick route, enter too, and p nothing", async () => {
  pool(queued("one"));
  render(Listed);
  await screen.findByText("one");
  await open();

  await fireEvent.keyDown(window, { key: "p" });
  expect(quick.item).toBeUndefined();

  await fireEvent.keyDown(window, { key: "r" });
  expect(quick.item).toBe("one");

  quick.close();
  await fireEvent.keyDown(window, { key: "Enter" });
  expect(quick.item).toBe("one");
});

test("a discard of the marked rows is asked first, then sent as one batch", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.click(
    within(head()).getByRole("button", { name: "Discard" }),
  );
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("Discard 2 items?")).toBeDefined();
  expect(asked()).not.toContain("POST /v1/batches");

  await fireEvent.click(
    within(dialog).getByRole("button", { name: "Discard" }),
  );

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "archive" },
    }),
  );
  expect(within(head()).queryByText(/selected/)).toBeNull();
});

test("Manual on the marked rows asks where they went, once, and marks every one in one batch", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.click(within(head()).getByRole("button", { name: "Manual" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByText("manual · 2 items")).toBeDefined();
  const where = within(dialog).getByLabelText("Where it went");
  await fireEvent.input(where, { target: { value: "Apple Notes" } });
  await fireEvent.keyDown(where, { key: "Enter" });
  const note = within(dialog).getByLabelText("Note");
  await fireEvent.input(note, { target: { value: "both" } });
  await fireEvent.keyDown(note, { key: "Enter" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "mark", place: { words: "Apple Notes" }, note: "both" },
    }),
  );
  expect(within(head()).queryByText(/selected/)).toBeNull();
});

test("the batch Manual sheet says how many marked rows already hold a mark, and still sends at once", async () => {
  const manual = (id: string) =>
    anItem(id, {
      routing: {
        records: 1,
        pending: 0,
        to: [{ kind: "user" }],
        templates: [],
      },
    });
  pool(held(anItem("fresh"), manual("one"), manual("two")));

  render(Listed, { props: { surface: "feed", headed: true } });
  await screen.findByText("fresh");
  await fireEvent.click(stampOf("fresh"), { metaKey: true });
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(within(head()).getByRole("button", { name: "Manual" }));
  expect(
    within(screen.getByRole("dialog")).getByText(
      "1 already manual, left as it is",
    ),
  ).toBeDefined();
  await fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Mark" }),
  );
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
});

test("the batch Manual sheet says nothing where no marked row holds a mark", async () => {
  pool(held(anItem("fresh"), anItem("other")));

  render(Listed, { props: { surface: "feed", headed: true } });
  await screen.findByText("fresh");
  await fireEvent.click(stampOf("fresh"), { metaKey: true });
  await fireEvent.click(within(head()).getByRole("button", { name: "Manual" }));

  expect(
    within(screen.getByRole("dialog")).queryByText(/already manual/),
  ).toBeNull();
});

test("the batch Manual sheet counts several marked rows that already hold a mark, and with every one held offers no Mark", async () => {
  const manual = (id: string) =>
    anItem(id, {
      routing: {
        records: 1,
        pending: 0,
        to: [{ kind: "user" }],
        templates: [],
      },
    });
  pool(held(manual("one"), manual("two")));

  render(Listed, { props: { surface: "feed", headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });
  await fireEvent.click(within(head()).getByRole("button", { name: "Manual" }));

  const dialog = screen.getByRole("dialog");
  expect(
    within(dialog).getByText("2 already manual, left as they are"),
  ).toBeDefined();
  const mark = within(dialog).getByRole("button", { name: "Mark" });
  expect(mark.hasAttribute("disabled")).toBe(true);
  await fireEvent.keyDown(within(dialog).getByLabelText("Where it went"), {
    key: "Enter",
    ctrlKey: true,
  });
  expect(asked()).not.toContain("POST /v1/batches");
});

/** Marks each row by its words with `mod` held, then discards them as one batch. */
async function discardMarked(...said: string[]) {
  for (const one of said) {
    await fireEvent.click(stampOf(one), { metaKey: true });
  }
  await fireEvent.click(
    within(head()).getByRole("button", { name: "Discard" }),
  );
  await fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Discard",
    }),
  );
}

test("a batch discard takes every row off the queue at once, the selected one too, and selects the row after", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await discardMarked("one", "two");

  await vi.waitFor(() => {
    expect(screen.queryByText("one")).toBeNull();
    expect(screen.queryByText("two")).toBeNull();
  });
  expect(stampOf("three").getAttribute("aria-expanded")).toBe("true");
});

test("read by when rows were processed, a batch discard moves every row it took, the selected one too", async () => {
  rememberKey("processed");
  pool(
    held(
      anItem("four", { createdAt: "2026-09-12T11:00:00.000Z" }),
      anItem("three", { createdAt: "2026-09-12T10:00:00.000Z" }),
      anItem("two", { createdAt: "2026-09-12T09:00:00.000Z" }),
      anItem("one", { createdAt: "2026-09-12T08:00:00.000Z" }),
    ),
  );

  render(Listed, { props: { surface: "feed", headed: true } });
  await screen.findByText("one");
  await discardMarked("two", "one");

  // Held, the selected row would stay last. The selection steps onto
  // `three`, which keeps its own place while the two discarded go first.
  const last = () =>
    [...document.querySelectorAll("[data-row]")].at(-1)?.textContent;
  await vi.waitFor(() => expect(last()).toContain("four"));
  expect(stampOf("three").getAttribute("aria-expanded")).toBe("true");
});

test("backing out of the question sends nothing and keeps the rows marked", async () => {
  pool(queued("one", "two"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });

  await fireEvent.click(
    within(head()).getByRole("button", { name: "Discard" }),
  );
  await fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Back" }),
  );

  expect(asked()).not.toContain("POST /v1/batches");
  expect(within(head()).getByText("1 selected")).toBeDefined();
});

test("unmarking the last row leaves the mode", async () => {
  pool(queued("one", "two"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("one"));

  expect(within(head()).queryByText(/selected/)).toBeNull();
});

test("marked rows carry the gutter's bar, and no row is boxed or offered what one row is given", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"));
  expect(offered("process")).toBeDefined();

  await fireEvent.click(stampOf("two"), { metaKey: true });

  expect(document.querySelectorAll("[data-gutter='marked']")).toHaveLength(2);
  expect(document.querySelectorAll("[data-gutter][data-cursor]")).toHaveLength(
    1,
  );
  expect(document.querySelectorAll("[data-rail][data-selected]")).toHaveLength(
    0,
  );
  await fireEvent.keyDown(window, { key: "r" });
  expect(went.to).toEqual([]);
});

test("while marking, a marked stamp is bold and every other is not", async () => {
  pool(queued("one", "two"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });

  expect(
    stampOf("one").querySelector("[data-marking='marked']"),
  ).not.toBeNull();
  expect(
    stampOf("two").querySelector("[data-marking='unmarked']"),
  ).not.toBeNull();
});

test("the cursor keeps its outline on a row it unmarks", async () => {
  pool(queued("one", "two"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });
  await fireEvent.click(stampOf("two"));

  expect(document.querySelector("[data-gutter='cursor']")).not.toBeNull();
});

test("a tag added on a marked row goes on every marked row at once, unasked", async () => {
  pool(queued("one", "two"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.click(
    screen.getByRole("button", { name: "Add a tag to every selected item" }),
  );
  const line = screen.getByRole("combobox", {
    name: "Add a tag to every selected item",
  });
  await fireEvent.input(line, { target: { value: "reading" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  expect(screen.queryByRole("dialog")).toBeNull();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "tag", tag: "reading" },
    }),
  );
});

test("after a batch tag that takes nothing off, a discard on the selected row still holds it", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });
  await fireEvent.click(
    screen.getByRole("button", { name: "Add a tag to every selected item" }),
  );
  const line = screen.getByRole("combobox", {
    name: "Add a tag to every selected item",
  });
  await fireEvent.input(line, { target: { value: "reading" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  (document.activeElement as HTMLElement | null)?.blur();

  await fireEvent.keyDown(window, { key: "Escape" });
  expect(stampOf("two").getAttribute("aria-expanded")).toBe("true");
  await discard();

  await screen.findByText("Discarded");
  expect(screen.getByText("two")).toBeDefined();
});

test("a tag taken off a marked row comes off every marked row", async () => {
  const reading = [
    { name: "reading", by: { kind: "person" as const }, addedAt: on(12, 8) },
  ];
  pool(
    holding(anItem("one", { tags: reading }), anItem("two", { tags: reading })),
  );

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.click(
    screen.getAllByRole("button", { name: "remove reading" })[0]!,
  );

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "untag", tag: "reading" },
    }),
  );
});

test("an unmarked row's tags are not controls while rows are marked", async () => {
  const reading = [
    { name: "reading", by: { kind: "person" as const }, addedAt: on(12, 8) },
  ];
  pool(holding(anItem("one"), anItem("two", { tags: reading })));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });

  expect(screen.queryByRole("button", { name: "remove reading" })).toBeNull();
  expect(screen.getByText("reading")).toBeDefined();
});

test("all marks every row the queue holds", async () => {
  pool(queued("one", "two", "three"));

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });

  await fireEvent.click(within(head()).getByRole("button", { name: "All" }));

  expect(within(head()).getByText("3 selected")).toBeDefined();
});

test("a trigger tag added on a marked row asks first, naming its template", async () => {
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
            folder: "create",
            triggerTag: "route/todo",
            fired: { records: 0 },
          },
        ],
      });
    }
    return queued("one", "two")(request);
  });
  await client.templates.load();

  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.click(
    screen.getByRole("button", { name: "Add a tag to every selected item" }),
  );
  const line = screen.getByRole("combobox", {
    name: "Add a tag to every selected item",
  });
  await fireEvent.input(line, { target: { value: "route/todo" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  const asking = await screen.findByRole("dialog");
  expect(within(asking).getByText("Route 2 items?")).toBeDefined();
  expect(
    within(asking).getByText("todo", { selector: "strong" }),
  ).toBeDefined();
  expect(asked()).not.toContain("POST /v1/batches");

  await fireEvent.click(within(asking).getByRole("button", { name: "Route" }));
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "tag", tag: "route/todo" },
    }),
  );
});

test("`/` puts the caret in the search line, and the words go on the address", async () => {
  pool(queued("one"));
  render(Listed, { props: { headed: true } });
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "/" });
  const line = screen.getByRole("searchbox", { name: "search" });
  expect(document.activeElement).toBe(line);

  await fireEvent.input(line, { target: { value: "bike rack" } });
  await vi.waitFor(() => {
    expect(String(went.to.at(-1))).toBe("http://localhost/?words=bike+rack");
  });
});

test("highlights in each row the words the queue is searched by", async () => {
  const highlights = registering();
  at.path = "/?words=BIKE";
  pool(queued("a bike rack", "a bíke shed"));
  render(Listed, { props: { headed: true } });
  await screen.findByText("a bike rack");

  await vi.waitFor(() => {
    expect(said(highlights())).toEqual(["bike", "bíke"]);
  });
});

test("highlights on each index line the words the queue is searched by, and not its tags", async () => {
  const highlights = registering();
  rememberView("index");
  at.path = "/?words=BIKE";
  pool(
    holding(
      anItem("a bike rack", {
        tags: [
          {
            name: "bike",
            by: { kind: "person" },
            addedAt: "2026-09-12T08:00:00.000Z",
          },
        ],
      }),
    ),
  );
  render(Listed, { props: { headed: true } });
  await screen.findByText("a bike rack");

  await vi.waitFor(() => {
    expect(said(highlights())).toEqual(["bike"]);
  });
  expect(highlights()[0]?.startContainer.parentElement?.textContent).toContain(
    "a bike rack",
  );
});

test("letting go of the last marked row ends marking with nothing selected", async () => {
  pool(queued("one", "two"));
  render(Listed, { props: { headed: true } });
  await screen.findByText("one");

  await fireEvent.click(stampOf("one"), { metaKey: true });
  expect(document.querySelectorAll("[data-gutter='marked']")).toHaveLength(1);

  await fireEvent.click(stampOf("one"), { metaKey: true });
  expect(document.querySelectorAll("[data-gutter='marked']")).toHaveLength(0);
  expect(document.querySelector("[data-foot]")).toBeNull();
  expect(document.querySelector("[data-rail][data-selected]")).toBeNull();
  expect(went.to).toEqual([]);
});

test("a queue whose first read has not set out draws its skeleton, and asks for no next page", async () => {
  pool(queued("one"));
  vi.spyOn(client, "enter").mockReturnValue(new Promise(() => undefined));
  const more = vi.spyOn(client, "loadQueue");
  onTestFinished(() => {
    vi.restoreAllMocks();
  });

  render(Listed);
  await vi.waitFor(() => {
    expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  });
  await new Promise((settle) => setTimeout(settle, 50));

  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  expect(more).not.toHaveBeenCalled();
});

// From the feed.

/** A row the feed gains while it is read slides in; what the pool's read brought draws still. */
test.each(["timeline", "index"] as const)(
  "a row captured meanwhile slides in, in the %s",
  async (view) => {
    rememberView(view);
    pool(held(anItem("one")));

    render(Listed, { props: { surface: "feed" } });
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

test("an index line opens into its whole row in place, without sliding", async () => {
  rememberView("index");
  pool(
    held(
      anItem("gone", { archived: { archivedAt: "2026-08-17T07:15:00.000Z" } }),
    ),
  );

  const { container } = render(Listed, { props: { surface: "feed" } });
  await screen.findByText("gone");

  await open();
  expect(container.querySelector("[data-rail][data-selected]")).not.toBeNull();
  expect(screen.getByText("Discarded")).toBeDefined();
  expect(commandOf("undiscard")).toBeDefined();
  expect(slid.calls.some((call) => call.still === false)).toBe(false);

  await fireEvent.keyDown(window, { key: "Enter" });
  expect(quick.item).toBe("gone");
});

test("keeps the place it was left at while it is drawn, whatever scrolls meanwhile", async () => {
  const many = [...Array(PAGE + 5).keys()].map((at) =>
    anItem(`row-${String(at)}`),
  );
  pool(held(...many));
  render(Listed, { props: { surface: "feed" } });
  await screen.findByText("row-0");
  Object.defineProperty(window, "scrollY", { configurable: true, value: 320 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));

  cleanup();
  arriving("popstate");
  render(Listed, { props: { surface: "feed" } });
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

test("draws a long feed once the view is on screen, and says it is drawing", async () => {
  const many = [...Array(PAGE + 5).keys()].map((at) =>
    anItem(`row-${String(at)}`),
  );
  pool((request) =>
    routeOf(request) === "GET /v1/feed"
      ? json(200, { values: many, next: "/v1/feed?after=past" })
      : json(200, { values: [] }),
  );
  render(Listed, { props: { surface: "feed" } });
  await screen.findByText("row-0");

  cleanup();
  arriving("popstate");
  render(Listed, { props: { surface: "feed" } });

  expect(screen.queryByText("row-0")).toBeNull();
  expect(document.querySelector("[data-skeleton]")).not.toBeNull();
  expect(underWay.now).toBe(true);
  // Under a skeleton the foot would stand in view, and ask for what is past it.
  expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();

  expect(await screen.findByText("row-0")).toBeDefined();
  expect(document.querySelector("[data-skeleton]")).toBeNull();
  expect(underWay.now).toBe(false);
  expect(screen.getByRole("button", { name: "Load more" })).toBeDefined();
});

test("j past the last row while its next page is read steps once it lands", async () => {
  const answer = paged();

  render(Listed, { props: { surface: "feed" } });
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
    await fireEvent.keyDown(window, { key: "r" });
    expect(quick.item).toBe("two");
  });
});

test("letting go while the next page is read does not select anything", async () => {
  const answer = paged();

  render(Listed, { props: { surface: "feed" } });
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

  render(Listed, { props: { surface: "feed", headed: true } });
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

  render(Listed, { props: { surface: "feed", headed: true } });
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

/** A capture the pool refuses leaves the client altogether, and with it the row it was selected on. */
test.each([
  ["queue", "b"],
  ["feed", "a"],
] as const)(
  "on the %s, a selected row the client no longer holds hands the selection to the row that took its place, %s",
  async (surface, next) => {
    const transport = pool((request) => {
      if (routeOf(request) === "POST /v1/captures") {
        return json(422, { error: { code: "payload-invalid" } });
      }
      return surface === "queue"
        ? queued("a", "b")(request)
        : held(anItem("a"), anItem("b"))(request);
    });
    render(Listed, { props: { surface } });
    await screen.findByText("b");

    transport.unreachable(true);
    await client.capture({ channel: "web-manual", text: "a thought refused" });
    await screen.findByText("a thought refused");
    await fireEvent.click(stampOf("a thought refused"));
    expect(stampOf("a thought refused").getAttribute("aria-expanded")).toBe(
      "true",
    );

    transport.unreachable(false);
    await client.drain();

    await vi.waitFor(() => {
      expect(screen.queryByText("a thought refused")).toBeNull();
    });
    expect(stamps(true)).toHaveLength(1);
    expect(stampOf(next).getAttribute("aria-expanded")).toBe("true");
  },
);

/**
 * A queue of sixty rows read 25 to a page, and a log that, once `behind`, answers
 * a page that does not reach the watcher's mark.
 */
function deepQueue() {
  const at = (n: number) =>
    `2026-08-17T10:${String(n).padStart(2, "0")}:00.000Z`;
  const rows = Array.from({ length: 60 }, (_, n) =>
    anItem(`row-${String(n).padStart(2, "0")}`, { createdAt: at(n) }),
  );
  const log = { behind: false };
  pool((request) => {
    const url = new URL(request.url);
    const route = routeOf(request);
    if (route === "GET /v1/actions") {
      return json(
        200,
        log.behind
          ? {
              values: Array.from({ length: 25 }, (_, n) => ({
                id: `b${String(n)}`,
                at: new Date().toISOString(),
                kind: "tagged",
                subject: "elsewhere",
                by: { kind: "person" },
                detail: { tag: "t" },
              })),
              next: "/v1/actions?after=2026-01-01T00:00:01.000Z,b24",
            }
          : {
              values: [
                {
                  id: "a0",
                  at: "2026-01-01T00:00:00.000Z",
                  kind: "captured",
                  subject: "row-00",
                  detail: {},
                },
              ],
            },
      );
    }
    if (route === "GET /v1/queue") {
      const after = url.searchParams.get("after");
      const from =
        after === null
          ? 0
          : rows.findIndex((row) => after.endsWith(`,${row.id}`)) + 1;
      const values = rows.slice(from, from + 25);
      const last = values.at(-1);
      return json(200, {
        values,
        ...(from + 25 < rows.length && last !== undefined
          ? { next: `/v1/queue?after=${last.createdAt},${last.id}` }
          : {}),
      });
    }
    return json(200, { values: [] });
  });
  return log;
}

const drawnRows = () =>
  [...document.querySelectorAll("[data-row]")].map((row) =>
    row.getAttribute("data-row"),
  );

/** Renders the queue walked to its end, the watcher's mark taken. */
async function walkedDeep() {
  const log = deepQueue();
  const told: boolean[] = [];
  const watching = client.actions.watch().subscribe((since) => {
    told.push(since.more);
  });
  render(Listed, { props: { headed: true } });
  await screen.findByText("row-00");
  await client.loadQueue();
  await client.loadQueue();
  await screen.findByText("row-59");
  await vi.waitFor(() => {
    expect(asked()).toContain("GET /v1/actions");
  });

  async function missed(): Promise<void> {
    const reads = asked().filter((route) => route === "GET /v1/queue").length;
    log.behind = true;
    client.actions.ask();
    await vi.waitFor(() => {
      expect(told).toEqual([true]);
    });
    await vi.waitFor(() => {
      expect(asked().filter((route) => route === "GET /v1/queue").length).toBe(
        reads + 1,
      );
    });
    await vi.waitFor(() => {
      expect(read(client.queue).loading).toBe(false);
    });
    await tick();
  }

  return { missed, stop: () => watching.unsubscribe() };
}

test("a catch-up longer than one page keeps a queue walked deep, and the rows marked past its first page", async () => {
  const { missed, stop } = await walkedDeep();
  await fireEvent.click(stampOf("row-40"), { metaKey: true });
  await fireEvent.click(stampOf("row-55"), { metaKey: true });
  const before = drawnRows();
  expect(before).toHaveLength(60);

  await missed();

  expect(drawnRows()).toEqual(before);
  expect(
    [...document.querySelectorAll("[data-marked]")].map((row) =>
      row.closest("[data-row]")?.getAttribute("data-row"),
    ),
  ).toEqual(["row-40", "row-55"]);
  stop();
});

test("a catch-up longer than one page keeps the selected row where it stood", async () => {
  const { missed, stop } = await walkedDeep();
  await fireEvent.click(stampOf("row-45"));
  const rail = () =>
    document
      .querySelector("[data-rail][data-selected]")
      ?.closest("[data-row]")
      ?.getAttribute("data-row");
  expect(rail()).toBe("row-45");

  await missed();

  expect(drawnRows()).toHaveLength(60);
  expect(drawnRows().indexOf("row-45")).toBe(45);
  expect(rail()).toBe("row-45");
  stop();
});

/** Three rows marked, and the cursor walked on to a fourth that is not. */
async function markThree() {
  await screen.findByText("one");
  for (const id of ["one", "two", "three"]) {
    await fireEvent.click(stampOf(id), { metaKey: true });
  }
  await fireEvent.keyDown(window, { key: "j" });
  expect(within(head()).getByText("3 selected")).toBeDefined();
}

test.each([
  ["r", "Route 3 items"],
  ["m", "manual · 3 items"],
  ["D", "Discard 3 items?"],
  ["t", "tag 3 selected"],
])(
  "%s on marked rows asks for them all, the cursor on a row left out",
  async (key, title) => {
    pool(queued("one", "two", "three", "four"));
    render(Listed, { props: { headed: true } });
    await markThree();

    await fireEvent.keyDown(window, { key });

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(title)).toBeDefined();
    expect(quick.item).toBeUndefined();
    expect(asked()).not.toContain("POST /v1/batches");
  },
);

test("u on marked rows sends one undiscard for them all, unasked", async () => {
  const archived = { archivedAt: "2026-08-17T10:00:00.000Z" };
  pool(held(anItem("one", { archived }), anItem("two", { archived })));
  render(Listed, { props: { surface: "feed", headed: true } });
  await screen.findByText("one");
  await fireEvent.click(stampOf("one"), { metaKey: true });
  await fireEvent.click(stampOf("two"), { metaKey: true });

  await fireEvent.keyDown(window, { key: "u" });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/batches");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      items: ["one", "two"],
      action: { kind: "unarchive" },
    }),
  );
});

test("Back from the question D asked of marked rows keeps them marked", async () => {
  pool(queued("one", "two", "three", "four"));
  render(Listed, { props: { headed: true } });
  await markThree();

  await fireEvent.keyDown(window, { key: "D" });
  const dialog = await screen.findByRole("dialog");
  await fireEvent.click(within(dialog).getByRole("button", { name: "Back" }));

  expect(within(head()).getByText("3 selected")).toBeDefined();
  expect(asked()).not.toContain("POST /v1/batches");
});

test("while rows are marked every deed is the batch's, and one row's others are not published", async () => {
  clipboard();
  pool(queued("one", "two", "three", "four"));
  render(Listed, { props: { headed: true } });
  await screen.findByText("one");
  await open();
  for (const id of ["edit", "copy", "open"] as const) {
    expect(offered(id)?.on?.kind).toBe("capture");
  }
  await fireEvent.keyDown(window, { key: "Escape" });

  await markThree();

  for (const id of ["edit", "copy", "open"] as const) {
    expect(offered(id)).toBeUndefined();
  }
  for (const id of ["process", "manual", "discard", "tag"] as const) {
    const on = offered(id)?.on;
    expect(on?.kind === "batch" ? on.items.map((item) => item.id) : on).toEqual(
      ["one", "two", "three"],
    );
  }
});

test("Select all is a command while rows are marked, and marks every row held", async () => {
  pool(queued("one", "two", "three", "four"));
  render(Listed, { props: { headed: true } });
  await markThree();

  await run("mark-all");

  expect(within(head()).getByText("4 selected")).toBeDefined();
});
