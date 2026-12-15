import { afterEach, expect, test, vi } from "vitest";

import { anItem, json } from "@notemap/client/testing";

import { pool } from "$testing/pool";
import { notices } from "$lib/notices.svelte";

import { commandsFor, type Surroundings } from "./item";

afterEach(() => {
  notices.clear();
  Reflect.deleteProperty(navigator, "clipboard");
});

/** What the browser hands a secure context, which jsdom has none of. */
function clipboard(): void {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn(() => Promise.resolve()) },
  });
}

const at: Surroundings = {
  onprocess: () => undefined,
  onedit: () => undefined,
};

function ids(item = anItem("one"), extra: Partial<Surroundings> = {}) {
  return commandsFor(item, { ...at, ...extra }).map((command) => command.id);
}

function take(id: string, item = anItem("one")): void {
  const found = commandsFor(item, at).find((command) => command.id === id);
  if (found === undefined || !("run" in found)) throw new Error(id);
  void found.run();
}

test("offers process, manual and discard for an ordinary item, none refused", () => {
  const commands = commandsFor(anItem("one"), at);
  const byId = Object.fromEntries(commands.map((c) => [c.id, c]));

  expect(byId["process"]?.refusal).toBeUndefined();
  expect(byId["manual"]?.refusal).toBeUndefined();
  expect(byId["discard"]?.refusal).toBeUndefined();
});

test("refuses manual offline, and refuses nothing once it is reachable again", () => {
  const item = anItem("one");
  const offline = commandsFor(item, { ...at, offline: true });
  expect(offline.find((c) => c.id === "manual")?.refusal).toBe(
    "pool out of reach",
  );

  const online = commandsFor(item, { ...at, offline: false });
  expect(online.find((c) => c.id === "manual")?.refusal).toBeUndefined();
});

test("refuses discard on an item already discarded", () => {
  const archived = anItem("one", {
    archived: { archivedAt: "2026-09-04T10:00:00.000Z" },
  });

  expect(
    commandsFor(archived, at).find((c) => c.id === "discard")?.refusal,
  ).toBe("already discarded");
});

test("offers undiscard only on an archived item", () => {
  expect(ids()).not.toContain("undiscard");

  const archived = anItem("one", {
    archived: { archivedAt: "2026-09-04T10:00:00.000Z" },
  });
  expect(ids(archived)).toContain("undiscard");
});

test("offers edit on an unprocessed item and not on a processed one", () => {
  expect(ids()).toContain("edit");

  const processed = anItem("one", {
    routing: { records: 1, pending: 0, to: [], templates: [] },
  });
  expect(ids(processed)).not.toContain("edit");
});

test("offers edit on a processed item where the surface revises, and never on a discarded one", () => {
  const routed = anItem("one", {
    routing: { records: 1, pending: 0, to: [], templates: [] },
  });
  const revising = (item: typeof routed) =>
    commandsFor(item, { ...at, revises: true }).map((command) => command.id);
  expect(revising(routed)).toContain("edit");

  const discarded = anItem("one", {
    archived: { archivedAt: "2026-11-01T10:00:00.000Z" },
  });
  expect(revising(discarded)).not.toContain("edit");
});

test("offers copy only with a clipboard and something for it to take", () => {
  expect(ids()).not.toContain("copy");

  clipboard();
  expect(ids()).toContain("copy");

  const bare = anItem("one", {
    payload: { type: "image", content: {}, metadata: {}, assets: [] },
  });
  expect(ids(bare)).not.toContain("copy");
});

test("labels the manual mark Manual", () => {
  const manual = commandsFor(anItem("one"), at).find((c) => c.id === "manual");
  expect(manual?.label).toBe("Manual");
});

test("goes to the address it is given, and to the log where it has none", () => {
  const item = anItem("one");

  const open = commandsFor(item, { ...at, address: "/items/one" }).find(
    (c) => c.id === "open",
  );
  expect(open?.label).toBe("Open");
  expect(open !== undefined && "href" in open ? open.href : undefined).toBe(
    "/items/one",
  );

  const history = commandsFor(item, at).find((c) => c.id === "open");
  expect(history?.label).toBe("History");
  expect(
    history !== undefined && "href" in history ? history.href : undefined,
  ).toBe("/log?item=one");
});

test("publishes tag only where the surface hands one over", () => {
  expect(ids()).not.toContain("tag");
  expect(ids(anItem("one"), { tag: () => undefined })).toContain("tag");
});

/**
 * A key may have taken this from a surface the row is not on, so there is no
 * row to draw a failure under: it speaks in the corner instead.
 */
test("says in the corner what copy could not take", async () => {
  pool(() => json(200, { values: [] }));
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: vi.fn(() => Promise.reject(new Error("no clipboard"))),
    },
  });

  take(
    "copy",
    anItem("one", {
      payload: {
        type: "text",
        content: { text: "a note" },
        metadata: {},
        assets: [],
      },
    }),
  );

  const said = await vi.waitFor(() => {
    const last = notices.shown.at(-1);
    if (last === undefined) throw new Error("nothing said");
    return last;
  });
  expect(said.what).toBe("no clipboard");
  expect(said.alarm).toBe(true);
});

function saying(text: string) {
  return anItem("one", {
    payload: { type: "note", content: { text }, metadata: {}, assets: [] },
  });
}

test("follows the first link in the item's words, a bare address included", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);

  take(
    "follow",
    saying("read https://one.example/a then [two](https://two.example/b)"),
  );

  expect(open).toHaveBeenCalledWith(
    "https://one.example/a",
    "_blank",
    "noopener,noreferrer",
  );
  open.mockRestore();
});

test("offers follow only where the words hold a link it would follow", () => {
  expect(ids(saying("no address here"))).not.toContain("follow");
  expect(ids(saying("[run](javascript:alert(1))"))).not.toContain("follow");
  expect(
    ids(
      anItem("one", {
        payload: { type: "image", content: {}, metadata: {}, assets: [] },
      }),
    ),
  ).not.toContain("follow");
});

test("follows an address written in angle brackets", () => {
  const open = vi.spyOn(window, "open").mockReturnValue(null);

  take("follow", saying("see <https://one.example/a>"));

  expect(open).toHaveBeenCalledWith(
    "https://one.example/a",
    "_blank",
    "noopener,noreferrer",
  );
  open.mockRestore();
});
