import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { taking } from "$testing/command";
import { commandOf } from "$lib/command/stack.svelte";
import { afterEach, expect, test, vi } from "vitest";

import { anItem, json, refusal, routeOf } from "@notemap/client/testing";

import { goto } from "$app/navigation";
import Capture from "$components/capture/Capture.svelte";
import { clipboard, viewport } from "$testing/dom";
import { client, pool } from "$testing/pool";
import { published } from "$lib/command/stack.svelte";
import { firings } from "$lib/routing/firings.svelte";
import { copy } from "$lib/command/item";
import { clearDraft, heldFiles, readDraft } from "$lib/capture/draft";
import { notices } from "$lib/status/notices.svelte";
import { tallying } from "$lib/status/tallies";
import { COUNTED_AFTER } from "$lib/client/waited.svelte";
import StatusLine from "./StatusLine.fixture.svelte";
import { panel } from "./panel.svelte";

/** The one element saying this, whatever spans it is drawn in. */
const says = (text: string) =>
  screen.getByText((_, element) => {
    const told = (node: Element) =>
      node.textContent?.replace(/\s+/g, " ").trim();
    return (
      element !== null &&
      told(element) === text &&
      [...element.children].every((child) => told(child) !== text)
    );
  });
vi.mock("$app/navigation", () => ({ goto: vi.fn() }));

function firstValueOf<T>(source: {
  subscribe(next: (value: T) => void): { unsubscribe(): void };
}): Promise<T> {
  return new Promise((resolve) => {
    const held = source.subscribe((value) => {
      resolve(value);
      queueMicrotask(() => held.unsubscribe());
    });
  });
}

afterEach(() => {
  panel.close();
  notices.clear();
  tallying.clear();
  vi.useRealTimers();
});

const quiet = () => json(200, { values: [] });

function anAction(id: string, kind: string, detail: Record<string, unknown>) {
  return {
    id,
    kind,
    subject: "one",
    by: { kind: "notemap" },
    at: `2026-09-03T10:0${id}:00.000Z`,
    detail,
  };
}

function command(id: string) {
  const found = published()
    .flatMap((get) => get())
    .findLast((one) => one.id === id);
  if (found === undefined || !("run" in found)) {
    throw new Error(`nothing publishes ${id}`);
  }
  return found;
}

async function opened() {
  await fireEvent.click(
    await screen.findByRole("button", { name: /^notices/ }),
  );
  return screen.getByRole("region", { name: "notices" });
}

test("says the newest live notice on the line", async () => {
  pool(quiet);
  render(StatusLine);

  notices.raise({ what: "routed · obsidian", why: "notes/inbox/picker.md" });
  const said = await screen.findByRole("status");
  expect(said.textContent).toContain("routed · obsidian");

  notices.raise({ what: "routing failed: taken.md", alarm: true });
  const wrong = await screen.findByRole("alert");
  expect(wrong.textContent).toContain("routing failed: taken.md");
});

test("what happened and what it happened to are two words apart", async () => {
  pool(quiet);
  render(StatusLine);

  notices.raise({ what: "routed", subject: "Vault" });
  expect((await screen.findByRole("status")).textContent).toBe("routed Vault");

  notices.raise({ what: "manual", about: "a note" });
  await vi.waitFor(() =>
    expect(screen.getByRole("status").textContent).toBe("manual: a note"),
  );
});

/** The line has room for a few words; the rest of a notice is the panel's. */
test("the line says what happened, and leaves why to the panel", async () => {
  pool(quiet);
  render(StatusLine);

  notices.raise({ what: "routed · vault", why: "notes/inbox/picker.md" });

  const said = await screen.findByRole("status");
  expect(said.textContent).not.toContain("notes/inbox/picker.md");
  const panel = await opened();
  expect(panel.textContent).toContain("notes/inbox/picker.md");
});

test("what a notice offers is taken from the line", async () => {
  pool(quiet);
  render(StatusLine);
  const put = vi.fn();

  notices.raise({ what: "discarded", offer: { label: "undo", take: put } });
  await fireEvent.click(await screen.findByRole("button", { name: "Undo" }));

  expect(put).toHaveBeenCalledTimes(1);
  await vi.waitFor(() => {
    expect(screen.queryByText("discarded")).toBeNull();
  });
});

test("nothing leaves the line while the pointer is over it", async () => {
  pool(quiet);
  render(StatusLine);
  vi.useFakeTimers();

  notices.raise({ what: "discarded", offer: { label: "undo", take: vi.fn() } });
  await vi.advanceTimersByTimeAsync(0);
  const line = screen.getByRole("status").closest("[role=presentation]")!;

  await fireEvent.pointerEnter(line);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(screen.queryByRole("status")).not.toBeNull();

  await fireEvent.pointerLeave(line);
  await vi.advanceTimersByTimeAsync(10_000);
  expect(screen.queryByRole("status")).toBeNull();
});

test("nothing leaves the line while focus is inside it", async () => {
  pool(quiet);
  render(StatusLine);
  vi.useFakeTimers();

  notices.raise({ what: "discarded", offer: { label: "undo", take: vi.fn() } });
  await vi.advanceTimersByTimeAsync(0);
  const undo = screen.getByRole("button", { name: "Undo" });

  await fireEvent.focusIn(undo);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(screen.queryByRole("status")).not.toBeNull();

  await fireEvent.focusOut(undo, { relatedTarget: document.body });
  await vi.advanceTimersByTimeAsync(10_000);
  expect(screen.queryByRole("status")).toBeNull();
});

/** The line lets go of a notice; the panel is where it can be read again. */
test("the panel reads back what the line has let go of", async () => {
  pool(quiet);
  render(StatusLine);
  vi.useFakeTimers();

  notices.raise({
    what: "routed · vault",
    why: "notes/a.md",
    about: "09-03 10:00 · a thought",
    href: "/items/one",
  });
  await vi.advanceTimersByTimeAsync(4_000);
  expect(screen.queryByRole("status")).toBeNull();

  const panel = await opened();
  const said = within(panel).getByRole("list", { name: "said" });
  expect(said.textContent).toContain("routed · vault");
  expect(said.textContent).toContain("a thought");
  expect(
    within(said).getByRole("link", { name: "Open" }).getAttribute("href"),
  ).toBe("/items/one");
  // Nothing is ever dismissed: a notice goes on its own and is read here.
  expect(within(said).queryByRole("button", { name: "dismiss" })).toBeNull();
});

/** The panel is where notices are read back, so it is there to open before anything is said. */
/** Nothing has to be cleared, but what went wrong while nobody looked is not lost. */
test("what went wrong is counted on notices until the panel is opened", async () => {
  pool(quiet);
  render(StatusLine);
  vi.useFakeTimers();

  notices.raise({ what: "routing failed", alarm: true });
  notices.raise({ what: "copied" });
  await vi.advanceTimersByTimeAsync(60_000);

  const toggle = screen.getByRole("button", { name: "notices, 1 gone wrong" });
  expect(toggle.textContent?.trim()).toBe("1");

  await fireEvent.click(toggle);
  expect(screen.getByRole("button", { name: "notices" })).toBeDefined();
});

/** Somebody reading the panel has seen what arrives in it. */
test("what goes wrong while the panel is open is not counted", async () => {
  pool(quiet);
  render(StatusLine);
  const panel = await opened();

  notices.raise({ what: "routing failed", alarm: true });
  await within(panel).findByText("routing failed");

  await vi.waitFor(() => {
    expect(notices.unseen).toBe(0);
  });
});

test("notices opens the panel when nothing has been said", async () => {
  pool(quiet);
  render(StatusLine);

  const panel = await opened();

  expect(panel.textContent).toContain("No notices.");
  expect(
    screen
      .getByRole("button", { name: "notices" })
      .getAttribute("aria-expanded"),
  ).toBe("true");
});

test("the panel opens and closes by command, and closes on a press on the veil", async () => {
  pool(quiet);
  render(StatusLine);
  notices.raise({ what: "copied" });

  command("notices").run();
  await screen.findByRole("region", { name: "notices" });

  // Over every surface while it is open, so `esc` is the panel's.
  command("back").run();
  await vi.waitFor(() => {
    expect(screen.queryByRole("region", { name: "notices" })).toBeNull();
  });

  command("notices").run();
  await screen.findByRole("region", { name: "notices" });
  await fireEvent.click(document.querySelector(".bg-veil")!);
  await vi.waitFor(() => {
    expect(screen.queryByRole("region", { name: "notices" })).toBeNull();
  });
});

/** Said once, kept in the panel, and the client lets go of what the pool never took. */
async function refusedOf() {
  return (await firstValueOf(client.outbox)).filter(
    (held) => held.state === "refused",
  );
}

test("a refusal is said as a notice, and the outbox lets it go", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/items/one/archive"
      ? refusal(404, "item-not-found")
      : quiet(),
  );
  render(StatusLine);

  await client.archive("one");
  await client.drain();

  const said = await screen.findByRole("alert");
  expect(said.textContent).toContain("discard refused");
  await vi.waitFor(async () => {
    expect(await refusedOf()).toHaveLength(0);
  });

  const panel = await opened();
  expect(panel.textContent).toContain("discard refused");
});

test("copying is said on the line, and the panel does not keep it", async () => {
  pool(quiet);
  clipboard();
  render(StatusLine);

  await copy(anItem("one"));

  expect((await screen.findByRole("status")).textContent).toContain("copied");
  const panel = await opened();
  expect(panel.textContent).not.toContain("copied");
});

test("copying a refused capture is said on the line, and the panel does not keep it", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? refusal(422, "payload-invalid")
      : quiet(),
  );
  clipboard();
  render(StatusLine);

  await client.capture({ channel: "web-manual", text: "a thought" });
  await client.drain();
  await screen.findByRole("alert");

  const panel = await opened();
  const held = within(panel).getByRole("list", { name: "refused" });
  await fireEvent.click(within(held).getByRole("button", { name: "copy" }));

  await vi.waitFor(() => {
    expect(
      screen
        .getAllByRole("status")
        .some((one) => one.textContent.includes("copied")),
    ).toBe(true);
  });
  expect(
    within(panel).getByRole("list", { name: "said" }).textContent,
  ).not.toContain("copied");
});

/** Its outbox entry is the only copy of what was written. */
test("a refused capture is held, whole, and counted until somebody decides", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? refusal(422, "payload-invalid")
      : quiet(),
  );
  render(StatusLine);

  await client.capture({ channel: "web-manual", text: "a thought\nand more" });
  await client.drain();

  const said = await screen.findByRole("alert");
  expect(said.textContent).toContain("capture refused");
  expect(await refusedOf()).toHaveLength(1);

  const panel = await opened();
  const held = within(panel).getByRole("list", { name: "refused" });
  expect(held.textContent).toContain("a thought\nand more");
  // Opening the panel is not deciding.
  expect(
    screen.getByRole("button", { name: "notices, 1 gone wrong" }),
  ).toBeDefined();

  await fireEvent.click(within(held).getByRole("button", { name: "delete" }));
  expect(await refusedOf()).toHaveLength(1);
  await fireEvent.click(within(held).getByRole("button", { name: "delete" }));

  await vi.waitFor(async () => {
    expect(await refusedOf()).toHaveLength(0);
  });
  expect(screen.getByRole("button", { name: "notices" })).toBeDefined();
});

test("a refused capture edited goes back to the capture page, its words drawn there, and is let go", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? refusal(422, "payload-invalid")
      : quiet(),
  );
  render(StatusLine);

  await client.capture({
    channel: "web-manual",
    text: "a thought",
    tags: ["idea"],
  });
  await client.drain();
  await screen.findByRole("alert");

  const panel = await opened();
  await fireEvent.click(within(panel).getByRole("button", { name: "edit" }));

  await vi.waitFor(async () => {
    expect(await refusedOf()).toHaveLength(0);
  });
  expect(readDraft()).toEqual({ text: "a thought", tags: ["idea"] });
  expect(vi.mocked(goto)).toHaveBeenLastCalledWith("/capture");

  // On a phone the page is the only place the draft is drawn, and it is drawn
  // there as the page opens.
  viewport(390);
  try {
    render(Capture, { form: "page" });
    expect(
      (screen.getByLabelText("What to capture") as HTMLTextAreaElement).value,
    ).toBe("a thought");
  } finally {
    viewport(1024);
    clearDraft();
  }
});

test("a refused capture edited puts back what it gave its trigger tags", async () => {
  pool((request) =>
    routeOf(request) === "POST /v1/captures"
      ? refusal(422, "payload-invalid")
      : quiet(),
  );
  render(StatusLine);

  await client.capture({
    channel: "web-manual",
    text: "a thought",
    tags: ["route/todo"],
    arguments: { "route/todo": { heading: "Next" } },
  });
  await client.drain();
  await screen.findByRole("alert");

  const panel = await opened();
  await fireEvent.click(within(panel).getByRole("button", { name: "edit" }));

  await vi.waitFor(async () => {
    expect(await refusedOf()).toHaveLength(0);
  });
  expect(readDraft()).toEqual({
    text: "a thought",
    tags: ["route/todo"],
    arguments: { "route/todo": { heading: "Next" } },
  });
  clearDraft();
});

test("counts the work this device holds, and lists it in the panel", async () => {
  const transport = pool(quiet);
  transport.unreachable(true);
  render(StatusLine);

  await client.tag("one", "kind/quote");

  await screen.findByRole(
    "button",
    { name: "1 waiting" },
    { timeout: 2 * COUNTED_AFTER },
  );
  expect(screen.getByText("Offline")).toBeDefined();

  command("notices").run();
  const waiting = await screen.findByRole("list", { name: "waiting to send" });
  expect(waiting.textContent?.replace(/\s+/g, " ")).toContain("tag kind/quote");
});

test("leaves the queue's size to the drawer, and is not drawn while nothing is true", async () => {
  const transport = pool(quiet);
  transport.counts = () => json(200, { queue: 14 });
  const { container } = render(StatusLine);

  await client.counts.load();

  expect(screen.queryByText(/14/)).toBeNull();
  // A pool that answers is the ordinary state, and says nothing.
  expect(screen.queryByText("Offline")).toBeNull();
  expect(container.querySelector("[data-status-line]")).toBeNull();

  notices.raise({ what: "copied" });
  await vi.waitFor(() => {
    expect(container.querySelector("[data-status-line]")).not.toBeNull();
  });
});

test("offline, nothing offers Cancel: not the line, and not the notices", async () => {
  const transport = pool(quiet);
  transport.unreachable(true);
  render(StatusLine);

  firings.opened({
    record: "r1",
    item: "one",
    name: "Research",
    until: Date.now() + 15_000,
  });

  await screen.findByText("Offline");
  expect(says("Routing by Research")).toBeDefined();
  expect(screen.queryByRole("button", { name: /Cancel/ })).toBeNull();

  command("notices").run();
  const flying = await screen.findByRole("list", { name: "on its way" });
  expect(within(flying).queryByRole("button", { name: "Cancel" })).toBeNull();
});

/** The log is the only place this is written, and nobody was reading it. */
test("says what logged while nobody was asking", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged });
    }
    if (route === "GET /v1/items/one") {
      return json(
        200,
        anItem("one", {
          payload: {
            type: "text",
            content: { text: "the picker needs a trail" },
            metadata: {},
            assets: [],
          },
        }),
      );
    }
    return quiet();
  });

  render(StatusLine);

  // The first read is the mark, and says nothing about what was already there.
  await vi.advanceTimersByTimeAsync(100);
  expect(screen.queryByRole("alert")).toBeNull();

  // As the pool writes a rejection: the failure, and giving up beside it.
  const failure = {
    code: "rejected-by-destination",
    detail: "taken.md is already there",
  };
  logged = [
    anAction("3", "work-abandoned", {
      work: "delivery",
      record: "r1",
      attempt: 1,
      failure,
    }),
    anAction("2", "delivery-failed", {
      record: "r1",
      attempt: 1,
      failure,
      retrying: false,
    }),
    ...logged,
  ];

  await vi.advanceTimersByTimeAsync(10_000);

  const said = await screen.findByRole("alert");
  expect(said.textContent).toContain("Rejected by");
  expect(said.textContent).toContain("taken.md is already there");

  // Which capture it was about, read in the panel: the log names an id.
  command("notices").run();
  await vi.waitFor(() => {
    const panel = screen.getByRole("list", { name: "said" });
    expect(panel.textContent).toContain("the picker needs a trail");
    expect(
      within(panel).getByRole("link", { name: "Open" }).getAttribute("href"),
    ).toBe("/items/one");
  });
});

test("does not repeat a landing this shell has already reported", async () => {
  vi.useFakeTimers();
  let logged: ReturnType<typeof anAction>[] = [];

  pool((request) =>
    routeOf(request).startsWith("GET /v1/actions")
      ? json(200, { values: logged })
      : quiet(),
  );

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  // What the composer said when the decision was made.
  notices.raise({ what: "routed · Vault", key: "record:r1" });
  await vi.advanceTimersByTimeAsync(4_000);
  logged = [anAction("2", "routed", { record: "r1", pointer: "a.md" })];

  await vi.advanceTimersByTimeAsync(10_000);

  expect(notices.shown).toHaveLength(0);
  expect(notices.said("record:r1")).toBe(true);
});

test("a landing made by hand offers to keep it as a template, and one a template made does not", async () => {
  vi.useFakeTimers();
  // The first read is the mark everything after it is counted from.
  let logged = [anAction("1", "captured", {})];

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged });
    }
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [{ id: "vault", name: "Vault", kind: "filesystem" }],
      });
    }
    if (route === "GET /v1/items/one") return json(200, anItem("one"));
    return quiet();
  });
  await client.destinations.load();

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  logged = [
    anAction("2", "routed", {
      record: "r1",
      destination: "vault",
      pointer: "a.md",
    }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);
  expect(notices.latest?.offer?.label).toBe("Save as template");

  logged = [
    anAction("3", "routed", {
      record: "r2",
      destination: "vault",
      pointer: "b.md",
      template: "t1",
      firedByTag: false,
    }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);
  expect(notices.latest?.why).toBe("b.md");
  expect(notices.latest?.offer).toBeUndefined();
});

test("says what was captured elsewhere, naming it once the client holds it", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "routed", { record: "r0" })];

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged });
    }
    if (route === "GET /v1/items") {
      return json(200, {
        values: [
          anItem("one", {
            payload: {
              type: "text",
              content: { text: "from the other device" },
              metadata: {},
              assets: [],
            },
          }),
        ],
      });
    }
    return quiet();
  });

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  logged = [anAction("2", "captured", {}), ...logged];
  await vi.advanceTimersByTimeAsync(10_000);

  const said = await screen.findByRole("status");
  expect(said.textContent).toContain("captured");
  command("notices").run();
  await vi.waitFor(() => {
    const panel = screen.getByRole("list", { name: "said" });
    expect(panel.textContent).toContain("from the other device");
  });
});

test("says nothing of arrivals in a catch-up too long to read out", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "routed", { record: "r0" })];
  const paged: { next?: string } = {};

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged, ...paged });
    }
    if (route === "GET /v1/items") {
      return json(200, { values: [anItem("one")] });
    }
    return quiet();
  });

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  logged = [anAction("9", "captured", {})];
  paged.next = "/v1/actions?after=2026-09-03T00%3A00%3A00.000Z%2C6";
  await vi.advanceTimersByTimeAsync(10_000);

  await screen.findByRole("alert");
  expect(notices.shown.map((notice) => notice.what)).toEqual([
    "1 or more things happened",
  ]);
});

/**
 * A read that could not reach back to its mark is somebody who has been away.
 * A page of failures is not a report of what they missed.
 */
test("a catch-up too long to read out is counted, not enumerated", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];
  const paged: { next?: string } = {};

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged, ...paged });
    }
    return quiet();
  });

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  // Nothing on the page reaches the mark, and there is a page after it.
  logged = ["9", "8", "7"].map((id) =>
    anAction(id, "delivery-failed", { record: `r${id}`, failure: {} }),
  );
  paged.next = "/v1/actions?after=2026-09-03T00%3A00%3A00.000Z%2C6";

  await vi.advanceTimersByTimeAsync(10_000);

  const said = await screen.findByRole("alert");
  expect(said.textContent).toContain("3 or more things happened");
  expect(notices.shown).toHaveLength(1);
});

test("a second long absence replaces the mark left by the first", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];
  const paged: { next?: string } = {};

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged, ...paged });
    }
    return quiet();
  });

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  paged.next = "/v1/actions?after=2026-09-03T00%3A00%3A00.000Z%2C6";
  logged = [anAction("9", "delivery-failed", { record: "r9", failure: {} })];
  await vi.advanceTimersByTimeAsync(10_000);
  await screen.findByRole("alert");

  logged = [anAction("99", "delivery-failed", { record: "r99", failure: {} })];
  await vi.advanceTimersByTimeAsync(5_000);

  expect(
    notices.shown.filter((notice) => notice.what.includes("things happened")),
  ).toHaveLength(1);
});

/** How it ended may be on a page nobody read, so the pool is asked. */
test("a catch-up too long to read out still closes the routes that ended", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];
  const paged: { next?: string } = {};

  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, { values: logged, ...paged });
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [{ id: "r1", state: "delivered" }] });
    }
    return quiet();
  });

  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);
  firings.opened({ record: "r1", item: "one", name: "Research" });
  firings.opened({ record: "r2", item: "two", name: "Reading" });

  logged = [
    anAction("9", "routed", { record: "r2", destination: "vault" }),
    anAction("8", "captured", {}),
  ];
  paged.next = "/v1/actions?after=2026-09-03T00%3A00%3A00.000Z%2C6";
  await vi.advanceTimersByTimeAsync(10_000);

  await vi.waitFor(() => {
    expect(firings.open).toHaveLength(0);
  });
});

/**
 * The window is the one thing between a mistyped tag and somebody's vault, so
 * the line says how long is left and offers the way out — and when it has
 * closed, that the delivery is under way rather than still waiting.
 */
test("a fired template counts down on the line, with its cancel", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-09-30T10:00:00.000Z"));
  const cancelled: string[] = [];

  pool((request) => {
    const route = routeOf(request);
    if (route === "POST /v1/routing/r1/cancel") {
      cancelled.push(route);
      return json(200, {});
    }
    return quiet();
  });
  render(StatusLine);

  firings.opened({
    record: "r1",
    item: "one",
    name: "Research",
    until: Date.parse("2026-09-30T10:00:15.000Z"),
  });
  await vi.advanceTimersByTimeAsync(0);

  expect(says("Routing by Research")).toBeDefined();
  expect(screen.getByText("15s")).toBeDefined();
  // Inside the window the decision is the person's to take back.
  expect(
    screen.getByRole("button", { name: "Cancel routing Research" }),
  ).toBeDefined();

  await vi.advanceTimersByTimeAsync(5_000);
  expect(screen.getByText("10s")).toBeDefined();

  await vi.advanceTimersByTimeAsync(10_000);
  expect(screen.queryByText(/^\d+s$/)).toBeNull();
  // Still in flight, and being attempted: a cancel now would be refused.
  expect(says("Sending to Research")).toBeDefined();
  expect(screen.queryByRole("button", { name: /routing Research/ })).toBeNull();

  // The pool could not reach it and will try again: between attempts it can be called off.
  firings.retrying("r1");
  await vi.advanceTimersByTimeAsync(0);
  expect(
    screen.getByRole("button", { name: "Cancel routing Research" }),
  ).toBeDefined();

  await fireEvent.click(
    screen.getByRole("button", { name: "Cancel routing Research" }),
  );
  await vi.waitFor(() => {
    expect(firings.open).toHaveLength(0);
  });
  expect(cancelled).toEqual(["POST /v1/routing/r1/cancel"]);
  // Said at once rather than a poll later, and the log's copy adds nothing.
  expect(notices.latest?.what).toBe("routing cancelled");
  expect(notices.said("cancelled:r1")).toBe(true);
});

test("a cancel the pool refuses says why", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-09-30T10:00:00.000Z"));

  pool((request) =>
    routeOf(request) === "POST /v1/routing/r1/cancel"
      ? json(409, { error: { code: "delivery-in-flight", record: "r1" } })
      : quiet(),
  );
  render(StatusLine);

  firings.opened({
    record: "r1",
    item: "one",
    name: "Research",
    until: Date.parse("2026-09-30T10:00:05.000Z"),
  });
  await vi.advanceTimersByTimeAsync(0);
  await fireEvent.click(
    screen.getByRole("button", { name: "Cancel routing Research" }),
  );

  await vi.waitFor(() => {
    expect(notices.latest?.what).toBe(
      "could not cancel: that delivery has already started; it cannot be called back",
    );
  });
  expect(notices.latest?.alarm).toBe(true);
});

test("the log opens a firing and closes it with the landing", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];

  pool((request) =>
    routeOf(request).startsWith("GET /v1/actions")
      ? json(200, { values: logged })
      : quiet(),
  );
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  logged = [
    anAction("2", "template-fired", {
      record: "r1",
      template: "t1",
      name: "Research links",
      until: "2099-01-01T00:00:00.000Z",
    }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);
  await vi.waitFor(() => says("Routing by Research links"));

  logged = [
    anAction("3", "routed", {
      record: "r1",
      template: "t1",
      firedByTag: true,
      destination: "vault",
      pointer: "research/a.md",
    }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);

  await vi.waitFor(() => {
    expect(firings.open).toHaveLength(0);
  });
  expect(notices.latest?.what).toBe("routed");
});

test("a window open before a reload is counted again, and one that ended is not", async () => {
  const fired = (id: string, record: string) =>
    anAction(id, "template-fired", {
      record,
      template: "t1",
      name: "Research links",
      until: "2099-01-01T00:00:00.000Z",
    });
  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions")) {
      return json(200, {
        values: new URL(request.url).searchParams.has("kind")
          ? [fired("2", "r1"), fired("1", "r0")]
          : [],
      });
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, {
        values: [
          { id: "r1", item: "one", state: "pending" },
          { id: "r0", item: "one", state: "delivered" },
        ],
      });
    }
    return quiet();
  });
  render(StatusLine);

  await vi.waitFor(() => {
    expect(firings.open.map((one) => one.record)).toEqual(["r1"]);
  });
});

test("more than one firing is counted, and each is cancelled in the panel", async () => {
  pool(quiet);
  render(StatusLine);

  firings.opened({ record: "r1", item: "one", name: "Research" });
  firings.opened({ record: "r2", item: "two", name: "Reading" });

  await fireEvent.click(
    await screen.findByRole("button", { name: /Routing 2/ }),
  );

  const flying = screen.getByRole("list", { name: "on its way" });
  expect(
    within(flying).getAllByRole("button", { name: "Cancel" }),
  ).toHaveLength(2);
});

test("a batch's routes are said as one, and called off with one cancel", async () => {
  const bodies: unknown[] = [];
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "POST /v1/batches") {
      return json(200, {
        batch: "b1",
        values: [
          { id: "one", outcome: "reserved", record: "r1", item: anItem("one") },
          { id: "two", outcome: "reserved", record: "r2", item: anItem("two") },
        ],
      });
    }
    if (route === "POST /v1/routing/cancel") {
      bodies.push(await request.json());
      return json(200, {
        values: [
          { record: "r1", outcome: "cancelled", item: anItem("one") },
          { record: "r2", outcome: "cancelled", item: anItem("two") },
        ],
      });
    }
    return quiet();
  });
  render(StatusLine);

  await client.batch(["one", "two"], { kind: "tag", tag: "route/research" });
  await client.drain();

  const cancel = await screen.findByRole("button", {
    name: /^Cancel routing 2 items/,
  });
  await fireEvent.click(cancel);

  await vi.waitFor(() => {
    expect(firings.open).toHaveLength(0);
  });
  expect(bodies).toEqual([{ records: ["r1", "r2"] }]);
  expect(notices.latest).toMatchObject({
    what: "0 items routed",
    why: "2 cancelled",
    href: expect.stringMatching(/^\/log\?batch=/),
  });
});

test("a batch of marks is said once, where it went, with an undo that takes them all back", async () => {
  vi.useFakeTimers();
  const bodies: unknown[] = [];
  let logged: Record<string, unknown>[] = [anAction("1", "captured", {})];
  pool(async (request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions"))
      return json(200, { values: logged });
    if (route === "POST /v1/batches") {
      const { batch } = (await request.json()) as { batch: string };
      logged = [
        { ...anAction("2", "routed", { record: "m1", target: "user" }), batch },
        { ...anAction("3", "routed", { record: "m2", target: "user" }), batch },
        ...logged,
      ];
      return json(200, {
        batch,
        values: [
          { id: "one", outcome: "manual", record: "m1", item: anItem("one") },
          { id: "two", outcome: "manual", record: "m2", item: anItem("two") },
        ],
      });
    }
    if (route === "POST /v1/routing/cancel") {
      bodies.push(await request.json());
      return json(200, {
        values: [
          { record: "m1", outcome: "cancelled", item: anItem("one") },
          { record: "m2", outcome: "cancelled", item: anItem("two") },
        ],
      });
    }
    return quiet();
  });
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  await client.batch(["one", "two"], {
    kind: "mark",
    place: { words: "Apple Notes" },
  });
  await client.drain();
  await vi.advanceTimersByTimeAsync(10_000);

  const said = notices.history.find((one) => one.what === "2 items marked");
  expect(said).toMatchObject({ subject: "Apple Notes" });
  expect(notices.history.some((one) => one.what === "marked processed")).toBe(
    false,
  );

  said?.offer?.take();
  await vi.waitFor(() => {
    expect(notices.latest).toMatchObject({
      what: "manual mark undone",
      subject: "2 items",
    });
  });
  expect(bodies).toEqual([{ records: ["m1", "m2"] }]);
});

test("a batch discard is said once, with an undo that unarchives what it archived and not what it skipped", async () => {
  vi.useFakeTimers();
  const sent: { items: string[]; action: { kind: string } }[] = [];
  pool(async (request) => {
    const route = routeOf(request);
    if (route === "POST /v1/batches") {
      const body = (await request.json()) as {
        batch: string;
        items: string[];
        action: { kind: string };
      };
      sent.push(body);
      return json(200, {
        batch: body.batch,
        values:
          body.action.kind === "archive"
            ? [
                { id: "one", outcome: "archived", item: anItem("one") },
                { id: "two", outcome: "skipped", item: anItem("two") },
                { id: "three", outcome: "archived", item: anItem("three") },
              ]
            : body.items.map((id) => ({
                id,
                outcome: "unarchived",
                item: anItem(id),
              })),
      });
    }
    return quiet();
  });
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  await client.batch(["one", "two", "three"], { kind: "archive" });
  await client.drain();
  await vi.advanceTimersByTimeAsync(10_000);

  const said = notices.history.find((one) => one.what === "2 items discarded");
  expect(said?.offer?.label).toBe("undo");

  said?.offer?.take();
  await client.drain();
  await vi.advanceTimersByTimeAsync(0);

  expect(sent.map((one) => one.action.kind)).toEqual(["archive", "unarchive"]);
  expect(sent[1]?.items).toEqual(["one", "three"]);
  expect(
    notices.history.some((one) => one.what === "2 items undiscarded"),
  ).toBe(true);
});

test("a batch that ends is said once, not once per item", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];
  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("GET /v1/actions"))
      return json(200, { values: logged });
    if (route === "POST /v1/batches") {
      return json(200, {
        batch: "b1",
        values: [
          { id: "one", outcome: "reserved", record: "r1", item: anItem("one") },
          { id: "two", outcome: "refused", error: { code: "no-such-item" } },
        ],
      });
    }
    return quiet();
  });
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  await client.batch(["one", "two"], { kind: "tag", tag: "route/research" });
  await client.drain();
  await vi.advanceTimersByTimeAsync(0);

  logged = [
    anAction("2", "routed", {
      record: "r1",
      template: "t1",
      firedByTag: true,
      destination: "vault",
    }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);

  await vi.waitFor(() => {
    expect(notices.latest).toMatchObject({
      what: "1 item routed",
      why: "1 refused",
      alarm: true,
    });
  });
  expect(notices.history.some((one) => one.what === "routed")).toBe(false);
});

test("signed out, it says only the work this device holds and whether the pool answers", async () => {
  pool(quiet);
  render(StatusLine, { shut: true });

  notices.raise({ what: "routed · vault" });

  expect(screen.queryByText("routed · vault")).toBeNull();
  expect(screen.queryByRole("button", { name: /^notices/ })).toBeNull();
  expect(
    published()
      .flatMap((get) => get())
      .some((one) => one.id === "notices"),
  ).toBe(false);
});

/** Taken back on the row, the line's own `undo` would refuse, so it goes. */
test("an undo taken elsewhere takes the line's undo away", async () => {
  pool(quiet);
  render(StatusLine);

  notices.raise({
    what: "manual",
    settles: "record:r1",
    offer: { label: "undo", take: vi.fn() },
  });
  await screen.findByRole("button", { name: "Undo" });

  notices.settled("record:r1");

  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });
  expect(screen.getByText("manual")).toBeDefined();
});

test("a decision taken back on another device takes the line's undo away", async () => {
  vi.useFakeTimers();
  let logged = [anAction("1", "captured", {})];

  pool((request) =>
    routeOf(request).startsWith("GET /v1/actions")
      ? json(200, { values: logged })
      : quiet(),
  );
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(100);

  notices.hold();
  notices.raise({
    what: "manual",
    settles: "record:r1",
    offer: { label: "undo", take: vi.fn() },
  });

  logged = [
    anAction("2", "delivery-cancelled", { record: "r1", target: "user" }),
    ...logged,
  ];
  await vi.advanceTimersByTimeAsync(10_000);

  expect(
    notices.shown.find((notice) => notice.what === "manual")?.offer,
  ).toBeUndefined();
});

/** The panel reads the same notice back, and may not offer what the line no longer does. */
test("an undo taken elsewhere leaves the panel too", async () => {
  pool(quiet);
  render(StatusLine);

  notices.raise({
    what: "manual",
    settles: "record:r1",
    offer: { label: "undo", take: vi.fn() },
  });
  const panel = await opened();
  expect(within(panel).getByRole("button", { name: "Undo" })).toBeDefined();

  notices.settled("record:r1");

  await vi.waitFor(() => {
    expect(within(panel).queryByRole("button", { name: "Undo" })).toBeNull();
  });
});

/** Most work drains at once, and a count that came and went would only move the line. */
test("work that drains at once is never counted", async () => {
  vi.useFakeTimers();
  const transport = pool(quiet);
  render(StatusLine);
  await vi.advanceTimersByTimeAsync(0);

  transport.unreachable(true);
  await client.tag("one", "kind/quote");
  await vi.advanceTimersByTimeAsync(COUNTED_AFTER - 100);
  expect(screen.queryByRole("button", { name: "1 waiting" })).toBeNull();

  await vi.advanceTimersByTimeAsync(200);
  expect(screen.getByRole("button", { name: "1 waiting" })).toBeDefined();
});

test("a refused capture edited puts every file it carried back in the box, by name", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route.startsWith("PUT /v1/assets/")) {
      return json(201, { id: route.slice("PUT /v1/assets/".length) });
    }
    return route === "POST /v1/captures"
      ? refusal(422, "payload-invalid")
      : quiet();
  });
  // Read back from wherever the client says the bytes are; jsdom fetches nothing.
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(new Response(new Blob(["bytes"])))),
  );
  render(StatusLine);

  const shot = await client.attach(
    new File(["bytes"], "shot.png", { type: "image/png" }),
  );
  const paper = await client.attach(
    new File(["%PDF"], "paper.pdf", { type: "application/pdf" }),
  );
  await client.capture({ channel: "web", text: "", assets: [shot, paper] });
  await client.drain();
  await screen.findByRole("alert");

  const panel = await opened();
  expect(panel.textContent).toContain("with 2 attachments");
  await fireEvent.click(within(panel).getByRole("button", { name: "edit" }));

  await vi.waitFor(async () => {
    expect(await refusedOf()).toHaveLength(0);
  });
  expect(heldFiles().map((file) => [file.name, file.type])).toEqual([
    ["shot.png", "image/png"],
    ["paper.pdf", "application/pdf"],
  ]);
  clearDraft();
  vi.unstubAllGlobals();
});

test("says offline with when the pool last answered", async () => {
  const { default: Counts } = await import("./Counts.svelte");
  render(Counts, {
    pending: 0,
    reachable: false,
    at: new Date(2026, 10, 18, 12, 17).toISOString(),
    ontoggle: () => {},
  });

  expect(screen.getByRole("status").textContent).toMatch(
    /Offline\s*, last answered 12:17/,
  );
});

test("the notices are cleared by command while the panel is open", async () => {
  pool(quiet);
  render(StatusLine);
  vi.useFakeTimers();
  notices.raise({ what: "routed", subject: "Vault" });
  await vi.advanceTimersByTimeAsync(4_000);
  vi.useRealTimers();
  expect(commandOf("clear-notices")).toBeUndefined();

  const drawn = await opened();
  expect(within(drawn).getByText(/routed/)).toBeDefined();

  await taking("clear-notices");
  await vi.waitFor(() =>
    expect(within(drawn).queryByText(/routed/)).toBeNull(),
  );
});
