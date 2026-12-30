import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import type { BeforeNavigate } from "@sveltejs/kit";

import { anItem, json, routeOf } from "@notemap/client/testing";

import { client, pool, sentUrls } from "$testing/pool";
import { address } from "$testing/address.svelte";
import { keyboard, viewport } from "$testing/dom";
import { taking } from "$testing/command";
import { commandOf } from "$lib/command/stack.svelte";
import { underWay } from "$lib/frame/under-way.svelte";
import { answer, held, opened, question } from "$lib/frame/leaving.svelte";
import Feed from "$components/feed/Feed.svelte";
import Queue from "$components/queue/Queue.svelte";

keyboard();

/** Every slide asked for, to tell a row that moved from one drawn still. */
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

/** Every navigation asked for, and how it settles: by default it is still on its way. */
const went = vi.hoisted(() => ({
  to: [] as string[],
  going: ((): Promise<void> => new Promise(() => undefined)) as (
    url: string,
  ) => Promise<void>,
}));
const replaced = vi.hoisted(() => ({ urls: [] as string[] }));
vi.mock("$app/navigation", () => ({
  goto: (url: string | URL) => {
    went.to.push(String(url));
    return went.going(String(url));
  },
  replaceState: (url: string | URL) => replaced.urls.push(String(url)),
}));

vi.mock("$app/state", () => import("$testing/address.svelte"));

afterEach(() => {
  slid.calls = [];
  went.to = [];
  went.going = () => new Promise(() => undefined);
  replaced.urls = [];
  address.path = "/";
  viewport(1024);
  localStorage.clear();
});

const RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a80",
  name: "research",
  destination: "vault-1",
  capability: "create",
  arguments: {},
  triggerTag: "route/research",
};

const quoted = (id: string) =>
  anItem(id, {
    tags: [
      {
        name: "kind/quote",
        by: { kind: "person" },
        addedAt: "2026-08-17T10:00:00.000Z",
      },
    ],
  });

function serving(values: { queue?: unknown[]; tags?: unknown[] } = {}) {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/queue" || route === "GET /v1/feed")
      return json(200, { values: values.queue ?? [] });
    if (route === "GET /v1/tags")
      return json(200, { values: values.tags ?? [] });
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    return json(200, { values: [] });
  });
}

test("offers the queue's tags in the filter sheet, trigger tags apart as templates, and takes one into the filter", async () => {
  serving({
    tags: [
      { name: "kind/quote", items: 9, unprocessed: 4 },
      { name: "done/only", items: 3, unprocessed: 0 },
      { name: "route/research", items: 2, unprocessed: 1 },
    ],
  });
  await client.templates.load();

  render(Queue);
  await fireEvent.keyDown(window, { key: "f" });
  const quote = await screen.findByText("kind/quote");

  // Counted as the queue counts: what it holds, and nothing it holds none of.
  expect(quote.closest("[data-tag]")?.textContent).toContain("4");
  expect(screen.queryByText("done/only")).toBeNull();
  const templates = screen.getByRole("listbox", { name: "Templates" });
  expect(within(templates).getByText("research")).toBeTruthy();
  expect(templates.querySelector("[data-icon=route]")).not.toBeNull();

  await fireEvent.mouseDown(quote);

  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/?tag=kind%2Fquote"]);
  });
});

test("opens on f, narrows as it is typed into, and takes a tag into the filter on enter", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving({
    tags: [
      { name: "kind/quote", items: 2, unprocessed: 0 },
      { name: "project/a", items: 2, unprocessed: 0 },
      { name: "lang/sv", items: 1, unprocessed: 0 },
    ],
  });

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const line = await screen.findByRole("combobox", { name: "Find a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));
  await screen.findByText("lang/sv");

  await fireEvent.input(line, { target: { value: "proj" } });
  expect(screen.queryByText("lang/sv")).toBeNull();
  await fireEvent.keyDown(line, { key: "Enter" });

  // Any set can be taken; the panel stays open for the next.
  await vi.waitFor(() => {
    expect(went.to).toEqual([
      "http://localhost/feed?tag=kind%2Fquote&tag=project%2Fa",
    ]);
  });
  expect(screen.getByRole("combobox", { name: "Find a tag" })).toBeTruthy();
});

test("takes a tag already in the filter back out of it", async () => {
  address.path = "/feed?tag=kind%2Fquote&tag=project%2Fa";
  serving({ tags: [{ name: "project/a", items: 2, unprocessed: 0 }] });

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });

  // In the filter though nothing is counted for it: it can still be taken off.
  const listed = await screen.findByRole("listbox", { name: "Tags" });
  await fireEvent.mouseDown(within(listed).getByText("kind/quote"));

  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/feed?tag=project%2Fa"]);
  });
});

test("shuts the dropdown on escape without byProcessed the filter", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving();

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const line = await screen.findByRole("combobox", { name: "Find a tag" });

  await fireEvent.keyDown(line, { key: "Escape" });

  expect(screen.queryByRole("combobox", { name: "Find a tag" })).toBeNull();
  expect(went.to).toEqual([]);
});

test("marks the tags a row carries that the surface is filtered by", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving({ queue: [quoted("one")] });

  render(Feed);
  await screen.findByText("one");

  const carried = screen
    .getAllByText("kind/quote")
    .map((word) => word.closest("[data-marked]"));
  expect(carried.some((mark) => mark !== null)).toBe(true);
});

test("reads the queue through the filter on its address, and counts it on the control", async () => {
  address.path = "/?tag=kind%2Fquote&tag=project%2Fa";
  serving({ queue: [quoted("one")] });

  render(Queue);
  await screen.findByText("one");

  const asked = sentUrls()
    .map((url) => new URL(url))
    .find((url) => url.pathname === "/v1/queue");
  expect(asked?.searchParams.getAll("tag")).toEqual([
    "kind/quote",
    "project/a",
  ]);

  expect(commandOf("filter")?.count).toBe(2);
});

test("leaves the filter alone on escape", async () => {
  address.path = "/feed?tag=kind%2Fquote&tag=project%2Fa";
  serving({ queue: [quoted("one")] });

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });

  expect(went.to).toEqual([]);
});

test("clears the whole filter from the panel at once", async () => {
  address.path = "/?tag=kind%2Fquote&tag=project%2Fa";
  serving();

  render(Queue);
  await fireEvent.keyDown(window, { key: "f" });
  await fireEvent.click(await screen.findByRole("button", { name: "Reset" }));

  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/"]);
  });
});

test("offers no clearing without a filter", async () => {
  serving();

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByRole("combobox", { name: "Find a tag" });

  expect(screen.queryByRole("button", { name: /^clear/ })).toBeNull();
});

test("says a filtered queue has nothing waiting, never that the queue is drained", async () => {
  address.path = "/?tag=kind%2Fquote";
  serving();

  render(Queue);

  expect(await screen.findByText(/Nothing matches kind\/quote\./)).toBeTruthy();
  expect(screen.queryByText("Queue is empty.")).toBeNull();

  await fireEvent.click(screen.getByRole("button", { name: /^Clear/ }));
  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/"]);
  });
});

test("says a filtered feed holds nothing tagged, rather than nothing captured", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving();

  render(Feed);

  expect(await screen.findByText(/Nothing matches kind\/quote\./)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Clear filter" })).toBeTruthy();
});

test("names the way back for a search alone as clearing the search", async () => {
  address.path = "/?words=zebra";
  serving();

  render(Queue);

  expect(
    await screen.findByRole("button", { name: "Clear search" }),
  ).toBeTruthy();
});

test("holds a selected row whose filter tag is taken off until the selection leaves it", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving({ queue: [quoted("one"), quoted("two")] });

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await client.untag("one", "kind/quote");

  expect(screen.getByText("one")).toBeTruthy();

  await fireEvent.keyDown(window, { key: "Escape" });

  await vi.waitFor(() => expect(screen.queryByText("one")).toBeNull());
  expect(screen.getByText("two")).toBeTruthy();
});

test("holds a selected row where it stood while the rows around it come and go", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  const at = (hour: number) => ({
    createdAt: `2026-09-12T${String(hour).padStart(2, "0")}:00:00.000Z`,
  });
  serving({
    queue: [
      { ...quoted("three"), ...at(10) },
      { ...quoted("two"), ...at(9) },
      { ...quoted("one"), ...at(8) },
    ],
  });

  render(Feed);
  await screen.findByText("one");

  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  await fireEvent.keyDown(window, { key: "j" });
  await client.untag("one", "kind/quote");
  await client.untag("three", "kind/quote");
  await vi.waitFor(() => expect(screen.queryByText("three")).toBeNull());
  await client.tag("three", "kind/quote");

  await vi.waitFor(() => expect(screen.getByText("three")).toBeTruthy());
  const [three, two, one] = ["three", "two", "one"].map((id) =>
    screen.getByText(id),
  );
  expect(
    three!.compareDocumentPosition(two!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    two!.compareDocumentPosition(one!) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("reads the queue through a filter the address names while it is drawn", async () => {
  const other = anItem("other");
  pool((request) => {
    const url = new URL(request.url);
    if (routeOf(request) !== "GET /v1/queue") return json(200, { values: [] });
    return json(200, {
      values:
        url.searchParams.getAll("tag").length === 0
          ? [quoted("one"), other]
          : [quoted("one")],
    });
  });

  render(Queue);
  await screen.findByText("other");

  address.path = "/?tag=kind%2Fquote";

  await vi.waitFor(() => expect(screen.queryByText("other")).toBeNull());
  expect(screen.getByText("one")).toBeTruthy();
  expect(
    sentUrls()
      .map((url) => new URL(url))
      .filter((url) => url.pathname === "/v1/queue")
      .map((url) => url.searchParams.getAll("tag")),
  ).toEqual([[], ["kind/quote"]]);
});

test("taking a filter off draws the whole feed back still, with no read to bring it", async () => {
  pool((request) => {
    const url = new URL(request.url);
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    return json(200, {
      values:
        url.searchParams.getAll("tag").length === 0
          ? [quoted("one"), anItem("other")]
          : [quoted("one")],
    });
  });
  address.path = "/feed";
  render(Feed);
  await screen.findByText("other");
  address.path = "/feed?tag=kind%2Fquote";
  await vi.waitFor(() => expect(screen.queryByText("other")).toBeNull());
  slid.calls = [];

  address.path = "/feed";

  await screen.findByText("other");
  expect(slid.calls.map((call) => call.node.textContent)).toContainEqual(
    expect.stringContaining("other"),
  );
  expect(slid.calls.every((call) => call.still === true)).toBe(true);
});

test("offers nothing past cached rows while a new filter's first page is read", async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((done) => (release = done));
  pool(async (request) => {
    const url = new URL(request.url);
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    if (url.searchParams.getAll("tag").length > 0) await gate;
    return json(200, { values: [quoted("one"), anItem("other")] });
  });
  address.path = "/feed";

  render(Feed);
  await screen.findByText("other");

  address.path = "/feed?tag=kind%2Fquote";
  await vi.waitFor(() => expect(screen.queryByText("other")).toBeNull());

  expect(screen.getByText("one")).toBeTruthy();
  expect(screen.queryByText(/Load more/)).toBeNull();
  release();
});

/** The panel's tags, open on the feed, and which of them it draws as taken. */
async function panelOfTags() {
  serving({
    tags: [
      { name: "kind/quote", items: 2, unprocessed: 0 },
      { name: "project/a", items: 2, unprocessed: 0 },
      { name: "lang/sv", items: 1, unprocessed: 0 },
    ],
  });
  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const listed = await screen.findByRole("listbox", { name: "Tags" });
  await within(listed).findByText("lang/sv");
  return {
    press: (tag: string) => fireEvent.mouseDown(within(listed).getByText(tag)),
    taken: () =>
      within(listed)
        .queryAllByRole("option", { selected: true })
        .map((option) => option.textContent?.replace(/[#\d]/g, "").trim())
        .sort(),
  };
}

/** Long enough for a frame and the task after it, and then some. */
const painted = () => new Promise((done) => setTimeout(done, 100));

test("a press is drawn in the panel at once, and goes to the address once that is painted", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");

  expect(taken()).toEqual(["project/a"]);
  expect(went.to).toEqual([]);
  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/feed?tag=project%2Fa"]);
  });
});

test("presses made before the address moves go to it as one, the last of them", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");
  await press("kind/quote");
  await press("project/a");

  expect(taken()).toEqual(["kind/quote"]);
  await painted();
  expect(went.to).toEqual(["http://localhost/feed?tag=kind%2Fquote"]);
});

test("a press taken back before it goes goes nowhere", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");
  await press("project/a");

  expect(taken()).toEqual([]);
  await painted();
  expect(went.to).toEqual([]);
});

test("going back before a press has gone lets the press go, and draws what the address names", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");
  address.path = "/feed?tag=lang%2Fsv";
  await tick();

  expect(taken()).toEqual(["lang/sv"]);
  await painted();
  expect(went.to).toEqual([]);
});

test("a press made while the last one is on its way waits for it, and then goes", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");
  await vi.waitFor(() => expect(went.to).toHaveLength(1));
  await press("kind/quote");
  address.path = "/feed?tag=project%2Fa";
  await tick();

  expect(taken()).toEqual(["kind/quote", "project/a"]);
  await vi.waitFor(() => {
    expect(went.to.at(-1)).toBe(
      "http://localhost/feed?tag=project%2Fa&tag=kind%2Fquote",
    );
  });
});

test("a press taking back one already on its way goes back once that lands", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();

  await press("project/a");
  await vi.waitFor(() => expect(went.to).toHaveLength(1));
  await press("project/a");
  address.path = "/feed?tag=project%2Fa";
  await tick();

  expect(taken()).toEqual([]);
  await vi.waitFor(() => {
    expect(went.to.at(-1)).toBe("http://localhost/feed");
  });
});

/** An edit with changes, open until the test ends, so leaving asks first. */
function editing(): void {
  onTestFinished(
    opened({
      about: "one",
      changed: () => true,
      save: () => Promise.resolve(true),
      revert: () => undefined,
      resume: () => undefined,
    }),
  );
}

test("a change whose navigation an edit kept open cancels is let go of, and the line with it", async () => {
  address.path = "/feed";
  await panelOfTags();
  editing();
  // As the layout's guard does: the navigation is cancelled and the edit asked about.
  went.going = (url) => {
    held({
      cancel: () => undefined,
      type: "goto",
      to: { url: new URL(url) },
      willUnload: false,
    } as unknown as BeforeNavigate);
    return Promise.resolve();
  };

  commandOf("search")?.field?.onsearch("bike", true);
  expect(commandOf("search")?.field?.words).toBe("bike");
  await vi.waitFor(() => expect(question.about).toBeDefined());
  await answer("stay");

  expect(underWay.now).toBe(false);
  expect(commandOf("search")?.field?.words).toBe("");
  expect(went.to).toHaveLength(1);
});

test("a press an edit kept open turns away holds nothing", async () => {
  address.path = "/feed";
  const { press, taken } = await panelOfTags();
  editing();

  await press("project/a");
  expect(question.about).toBeDefined();
  await answer("stay");

  expect(taken()).toEqual([]);
  expect(underWay.now).toBe(false);
  await painted();
  expect(went.to).toEqual([]);
});

test("a view turned while a press waits to go is the view it goes to", async () => {
  address.path = "/feed";
  const { press } = await panelOfTags();

  await press("project/a");
  const view = commandOf("view");
  if (view !== undefined && "run" in view) void view.run();

  await vi.waitFor(() => {
    expect(went.to).toEqual([
      "http://localhost/feed?tag=project%2Fa&view=index",
    ]);
  });
});

test("a box in the panel changes at once rather than fading, so a slow list never holds it half-way", async () => {
  address.path = "/feed";
  const { press } = await panelOfTags();

  await press("project/a");

  const listed = screen.getByRole("listbox", { name: "Tags" });
  const box = within(listed)
    .getByRole("option", { selected: true })
    .querySelector("span");
  expect(box?.className).toContain("bg-ink");
  expect(box?.className).not.toMatch(/transition/);
});

test("a change is under way, for the line along the top, until the address names it", async () => {
  address.path = "/feed";
  const { press } = await panelOfTags();
  expect(underWay.now).toBe(false);

  await press("project/a");
  expect(underWay.now).toBe(true);

  await vi.waitFor(() => expect(went.to).toHaveLength(1));
  expect(underWay.now).toBe(true);
  address.path = "/feed?tag=project%2Fa";
  await tick();
  expect(underWay.now).toBe(false);
});

test("keeps the caret in the panel's line when the filter is cleared", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving();

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const line = await screen.findByRole("combobox", { name: "Find a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  await fireEvent.click(screen.getByRole("button", { name: "Reset" }));

  expect(document.activeElement).toBe(line);
});

test("shuts the sheet on a press on its veil, and on Show", async () => {
  serving();

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByRole("combobox", { name: "Find a tag" });

  await fireEvent.click(document.querySelector(".bg-veil")!);
  await vi.waitFor(() => {
    expect(screen.queryByRole("combobox", { name: "Find a tag" })).toBeNull();
  });

  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByRole("combobox", { name: "Find a tag" });
  await fireEvent.click(screen.getByRole("button", { name: /^Show/ }));
  await vi.waitFor(() => {
    expect(screen.queryByRole("combobox", { name: "Find a tag" })).toBeNull();
  });
});

test("says which tags are in the filter as the listbox's selection", async () => {
  address.path = "/feed?tag=kind%2Fquote";
  serving({
    tags: [
      { name: "kind/quote", items: 2, unprocessed: 0 },
      { name: "project/a", items: 2, unprocessed: 0 },
    ],
  });

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const listed = await screen.findByRole("listbox", { name: "Tags" });
  await within(listed).findByText("project/a");

  expect(
    within(listed)
      .getAllByRole("option", { selected: true })
      .map((option) => option.textContent?.trim()),
  ).toEqual([expect.stringContaining("kind/quote")]);
});

test("a tag in the filter panel changes when pressed, never when pointed at", async () => {
  serving({
    tags: [
      { name: "kind/quote", items: 2, unprocessed: 0 },
      { name: "project/a", items: 2, unprocessed: 0 },
    ],
  });

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const listed = await screen.findByRole("listbox", { name: "Tags" });
  const chip = await within(listed).findByRole("option", {
    name: /project\/a/,
  });
  const line = screen.getByRole("combobox", { name: "Find a tag" });
  const drawn = chip.outerHTML;

  await fireEvent.mouseEnter(chip);

  expect(chip.outerHTML).toBe(drawn);
  expect(line.getAttribute("aria-activedescendant")).toBeNull();
});

test("opens a new filter at the top, not where the list shrinking under it scrolled", async () => {
  let release: () => void = () => undefined;
  const gate = new Promise<void>((done) => (release = done));
  pool(async (request) => {
    if (routeOf(request) !== "GET /v1/feed") return json(200, { values: [] });
    if (new URL(request.url).searchParams.getAll("tag").length > 0) await gate;
    return json(200, { values: [quoted("one")] });
  });
  address.path = "/feed";

  render(Feed);
  await screen.findByText("one");

  address.path = "/feed?tag=kind%2Fquote";
  await tick();
  Object.defineProperty(window, "scrollY", { configurable: true, value: 500 });
  await fireEvent.scroll(window);
  await fireEvent(window, new Event("scrollend"));
  vi.mocked(window.scrollTo).mockClear();
  release();

  await vi.waitFor(() =>
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0 }),
  );
});

test("offers the feed's states, destinations and sources above its tags, and takes discarded as archived", async () => {
  address.path = "/feed";
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/sources")
      return json(200, {
        values: [
          { id: "memos", items: 3, lastCapturedAt: "2026-08-17T10:00:00.000Z" },
        ],
      });
    if (route === "GET /v1/destinations")
      return json(200, {
        values: [{ id: "vault-1", name: "obsidian", kind: "filesystem" }],
      });
    return json(200, { values: [] });
  });
  await client.destinations.load().catch(() => undefined);

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });

  const states = await screen.findByRole("listbox", { name: "State" });
  expect(
    within(states)
      .getAllByRole("option")
      .map((one) => one.textContent?.trim()),
  ).toEqual(["unprocessed", "routed", "discarded", "revised"]);
  const sources = await screen.findByRole("listbox", { name: "Source" });
  await within(sources).findByText("memos");

  await fireEvent.mouseDown(within(states).getByText("discarded"));
  await vi.waitFor(() => {
    expect(went.to).toEqual(["http://localhost/feed?state=archived"]);
  });
});

test("counts a source on the queue by what the queue holds of it, and offers every template's trigger", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/sources")
      return json(200, {
        values: [
          {
            id: "web",
            items: 15,
            unprocessed: 8,
            lastCapturedAt: "2026-08-17T10:00:00.000Z",
          },
        ],
      });
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    return json(200, { values: [] });
  });
  await client.templates.load().catch(() => undefined);

  render(Queue);
  await fireEvent.keyDown(window, { key: "f" });

  const sources = await screen.findByRole("listbox", { name: "Source" });
  const web = await within(sources).findByText("web");
  expect(web.parentElement?.textContent).toContain("8");
  expect(web.parentElement?.textContent).not.toContain("15");
  expect(
    await screen.findByRole("listbox", { name: "Templates" }),
  ).toBeDefined();
});

test("offers the queue no state or destination band", async () => {
  serving();

  render(Queue);
  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByRole("combobox", { name: "Find a tag" });

  expect(screen.queryByRole("listbox", { name: "State" })).toBeNull();
  expect(screen.queryByRole("listbox", { name: "Destination" })).toBeNull();
});

test("reads the feed through the states on its address, counts them, and says them when emptied", async () => {
  address.path = "/feed?state=routed&state=archived&tag=kind%2Fquote";
  serving();

  render(Feed);

  expect(
    await screen.findByText(
      /Nothing matches routed or discarded and kind\/quote\./,
    ),
  ).toBeTruthy();
  const asked = sentUrls()
    .map((url) => new URL(url))
    .find((url) => url.pathname === "/v1/feed");
  expect(asked?.searchParams.getAll("state")).toEqual(["routed", "archived"]);
  expect(commandOf("filter")?.count).toBe(3);
});

test("leaves a state on the queue's address out of what it reads", async () => {
  address.path = "/?state=routed&source=memos";
  serving();

  render(Queue);
  await screen.findByText(/Nothing matches from memos\./);

  const asked = sentUrls()
    .map((url) => new URL(url))
    .find((url) => url.pathname === "/v1/queue");
  expect(asked?.searchParams.getAll("state")).toEqual([]);
  expect(asked?.searchParams.getAll("source")).toEqual(["memos"]);
});

test("opened by a tap on a phone, the filter sheet leaves its tag line alone, so no keyboard rises", async () => {
  viewport(390);
  serving({ tags: [{ name: "kind/quote", items: 2, unprocessed: 1 }] });

  render(Queue);
  await fireEvent.pointerDown(window);
  const filter = commandOf("filter");
  if (filter !== undefined && "run" in filter) filter.run();
  await screen.findByText("kind/quote");

  expect(document.activeElement).not.toBe(
    screen.getByRole("combobox", { name: "Find a tag" }),
  );
});

test("opened by f, the filter sheet's tag line takes what is typed", async () => {
  viewport(390);
  serving({ tags: [{ name: "kind/quote", items: 2, unprocessed: 1 }] });

  render(Queue);
  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByText("kind/quote");

  expect(document.activeElement).toBe(
    screen.getByRole("combobox", { name: "Find a tag" }),
  );
});

test("clicked open when wide, the filter sheet's tag line takes what is typed", async () => {
  viewport(1280);
  serving({ tags: [{ name: "kind/quote", items: 2, unprocessed: 1 }] });

  render(Queue);
  await fireEvent.pointerDown(window);
  const filter = commandOf("filter");
  if (filter !== undefined && "run" in filter) filter.run();
  await screen.findByText("kind/quote");

  expect(document.activeElement).toBe(
    screen.getByRole("combobox", { name: "Find a tag" }),
  );
});

/** The panel reads the tags again whenever it opens, and the pool may rank them anew. */
test("keeps the order it opened with while open, and takes the pool's new one when opened again", async () => {
  address.path = "/feed";
  const first = [
    { name: "kind/quote", items: 2, unprocessed: 0 },
    { name: "project/a", items: 2, unprocessed: 0 },
  ];
  const tags = { values: first };
  pool((request) =>
    routeOf(request) === "GET /v1/tags"
      ? json(200, { values: tags.values })
      : json(200, { values: [] }),
  );
  const order = () =>
    [...document.querySelectorAll("[data-tag]")].map((one) =>
      one.getAttribute("data-tag"),
    );

  render(Feed);
  await fireEvent.keyDown(window, { key: "f" });
  const line = await screen.findByRole("combobox", { name: "Find a tag" });
  await screen.findByText("project/a");
  expect(order()).toEqual(["kind/quote", "project/a"]);

  tags.values = [...first].reverse();
  await client.tags.load();
  await tick();
  expect(order()).toEqual(["kind/quote", "project/a"]);

  await fireEvent.keyDown(line, { key: "Escape" });
  await vi.waitFor(() => {
    expect(screen.queryByRole("combobox", { name: "Find a tag" })).toBeNull();
  });
  await fireEvent.keyDown(window, { key: "f" });
  await screen.findByRole("combobox", { name: "Find a tag" });
  await vi.waitFor(() => {
    expect(order()).toEqual(["project/a", "kind/quote"]);
  });
});

test.each([
  ["queue", Queue, "/", "http://localhost/"],
  ["feed", Feed, "/feed", "http://localhost/feed"],
] as const)(
  "clearing the filters is the %s's own command, while anything narrows it",
  async (_, Surface, whole, cleared) => {
    address.path = whole;
    serving();
    const first = render(Surface);
    await tick();
    expect(commandOf("filter")).toBeDefined();
    expect(commandOf("clear-filters")).toBeUndefined();
    first.unmount();

    address.path = `${whole}?tag=kind%2Fquote`;
    render(Surface);
    await taking("clear-filters");

    await vi.waitFor(() => expect(went.to).toEqual([cleared]));
  },
);
