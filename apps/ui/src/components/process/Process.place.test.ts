import { cleanup, fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { asked as sentTo, json, routeOf } from "@notemap/client/testing";
import { viewport } from "$testing/dom";
import { asked, pool, sent } from "$testing/pool";
import {
  VAULT,
  TEXT,
  DIRECTORY_REQUIRED,
  capability,
  describes,
  CREATE_ASKABLE,
  CREATE_WITH_DEFAULT,
  CREATE_OR_APPEND,
  aDestination,
  answered,
  serving,
  servingBrowsable,
  servingVault,
  draw,
  choose,
  stayed,
  held,
  commit,
  drawAbout,
  routed,
  holding,
  section,
  servingHeadings,
  ASKABLE,
  CREATE_OR_APPEND_HEADED,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** A field that may name only what the destination has, as an are.na channel is. */
const CREATE_OFFERED_ONLY = capability(
  "create",
  {
    directory: { ...ASKABLE, "x-notemap-offered-only": true },
    filename: TEXT,
  },
  DIRECTORY_REQUIRED,
);

const CREATE_ASKABLE_PATH = capability(
  "create",
  {
    directory: { ...ASKABLE, "x-notemap-path": "folders" },
    filename: { ...TEXT, "x-notemap-path": "leaf" },
  },
  DIRECTORY_REQUIRED,
);

/**
 * A row in a browse, taken the way the typed line's tree is taken: `mousedown`
 * on the text, the rows being options rather than buttons so that `↑↓` can walk
 * them without moving focus off the line.
 */
const entry = async (text: string) =>
  fireEvent.mouseDown(await screen.findByText(text));

test("browses a field that can be asked about, and takes the scope stood in", async () => {
  servingBrowsable((scope) =>
    scope === undefined
      ? {
          kind: "answered",
          entries: [{ label: "inbox", value: "inbox", scope: "inbox" }],
          truncated: false,
        }
      : {
          kind: "answered",
          entries: [{ label: "drafts", value: `${scope}/drafts` }],
          truncated: false,
        },
  );

  draw();
  await choose(/Vault/);

  await entry("inbox/");
  await choose(/Use inbox/);

  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "inbox",
  );
});

test("a refusal to browse is not an alarm, and typing still works beside it", async () => {
  servingBrowsable(() => ({
    kind: "unreachable",
    detail: "the vault is not mounted",
  }));

  draw();
  await choose(/Vault/);

  await screen.findByText(/the vault is not mounted/);
  expect(screen.queryByRole("alert")).toBeNull();

  await fireEvent.input(screen.getByLabelText("directory"), {
    target: { value: "inbox" },
  });
  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "inbox",
  );
});

test("a typed value that was never listed still routes", async () => {
  const transport = servingBrowsable(() => ({
    kind: "answered",
    entries: [],
    truncated: false,
  }));

  draw();
  await choose(/Vault/);

  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "brand-new-folder" },
  });
  await commit();

  await stayed();

  const routed = sentTo(transport).find(
    (request) => routeOf(request) === "POST /v1/items/one/route",
  );
  const body = (await routed?.clone().json()) as {
    arguments: Record<string, unknown>;
  };
  expect(body.arguments).toEqual({ directory: "brand-new-folder" });
});

test("a field marked as no path gets the schema-driven control", async () => {
  servingBrowsable(() => ({
    kind: "answered",
    entries: [{ label: "inbox", value: "inbox" }],
    truncated: false,
  }));

  draw();
  await choose(/Vault/);

  // Both controls are a combobox now, so what tells them apart is the list:
  // the line draws a hierarchy it calls `places`, this draws the field's own.
  expect(
    await screen.findByRole("listbox", { name: "directory candidates" }),
  ).toBeDefined();
  expect(screen.queryByRole("listbox", { name: "places" })).toBeNull();
  expect(await screen.findByText("inbox")).toBeDefined();
});

/** The seam decides on the field's mark, whatever the kind is called. */
test("a field marked as a path gets the typed line instead", async () => {
  servingBrowsable(
    () => ({
      kind: "answered",
      entries: [{ label: "inbox", value: "inbox" }],
      truncated: false,
    }),
    CREATE_ASKABLE_PATH,
  );

  draw();
  await choose(/Vault/);

  expect(await screen.findByRole("listbox", { name: "places" })).toBeDefined();
  expect(
    screen.queryByRole("listbox", { name: "directory candidates" }),
  ).toBeNull();
});

test("walks through an entry that is only somewhere to look, and takes the one past it", async () => {
  servingBrowsable((scope) =>
    scope === undefined
      ? answered([{ label: "projects", scope: "projects" }])
      : answered([{ label: "fiction.md", value: "projects/fiction.md" }]),
  );

  draw();
  await choose(/Vault/);

  await entry("projects/");
  await screen.findByText("fiction.md");

  // A scope the field may not hold is not offered as something to take.
  expect(screen.queryByRole("button", { name: /^use / })).toBeNull();
  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "",
  );

  await entry("fiction.md");
  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "projects/fiction.md",
  );
});

test("empties a field browsed to and then left, from the top and only there", async () => {
  servingBrowsable((scope) =>
    scope === undefined
      ? answered([{ label: "inbox", value: "inbox", scope: "inbox" }])
      : answered([]),
  );

  draw();
  await choose(/Vault/);
  await screen.findByText("inbox/");

  expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

  await entry("inbox/");
  await choose(/Use inbox/);
  await choose("Back");
  await choose("Clear");

  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "",
  );
});

test("draws two entries that share a label", async () => {
  servingBrowsable(() =>
    answered([
      { label: "notes", value: "a/notes", scope: "a/notes" },
      { label: "notes", value: "b/notes", scope: "b/notes" },
    ]),
  );

  draw();
  await choose(/Vault/);

  expect(await screen.findAllByText("notes/")).toHaveLength(2);
});

test("drops an answer for a scope it has already left", async () => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });

  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "kanban" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_ASKABLE));
    }
    if (route.endsWith("/candidates")) {
      if (new URL(request.url).searchParams.get("scope") === null) {
        return json(
          200,
          answered([{ label: "inbox", value: "inbox", scope: "inbox" }]),
        );
      }
      await held;
      return json(200, answered([{ label: "buried", value: "inbox/buried" }]));
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);

  // Descend into an answer that hangs, then leave before it lands.
  await entry("inbox/");
  await choose("Back");
  await screen.findByText("inbox/");

  release();
  await held;
  await new Promise((resolve) => setTimeout(resolve, 0));

  expect(screen.queryByText("buried")).toBeNull();
  expect(screen.getByText("inbox/")).toBeDefined();
});

test("stores what the person meant, not the word that was drawn", async () => {
  const transport = servingVault([
    { label: "decisions.md", value: "decisions.md" },
  ]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox");
  await fireEvent.input(line, { target: { value: "decisions.md" } });
  await screen.findByText("append here");
  await commit();

  await vi.waitFor(async () => {
    expect(await routed(transport)).toMatchObject({
      capability: "create-or-append",
      arguments: { path: "decisions.md" },
    });
  });
});

/**
 * A `+` says the delivery will make this, and appending makes nothing: drawn
 * under the note it is going into, it reads as a second note beside it.
 */
test("draws no + where the line lands on a note that is there", async () => {
  servingVault([{ label: "decisions.md", value: "decisions.md" }]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox");
  await fireEvent.input(line, { target: { value: "decisions.md" } });
  await screen.findByText("append here");

  expect(screen.queryByText("+ decisions.md")).toBeNull();
  // The note's own row instead, marked as the one the line holds.
  const row = screen.getByRole("option", { name: /^decisions\.md/ });
  expect(row.className).toContain("underline");
  expect(row.getAttribute("aria-disabled")).toBeNull();
});

test("still draws a + for a note that is not there", async () => {
  servingVault([{ label: "decisions.md", value: "decisions.md" }]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox");
  await fireEvent.input(line, { target: { value: "thoughts.md" } });

  expect(await screen.findByText("+ thoughts.md")).toBeDefined();
  expect(screen.queryByText("append here")).toBeNull();
});

/** A reflex `⏎` on a half-typed folder used to make a file of it. */
test("enter on a half-typed place completes it and routes nothing, and mod-enter routes", async () => {
  const transport = servingVault([{ label: "projects", scope: "projects" }]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = (await screen.findByRole("combobox")) as HTMLInputElement;
  await fireEvent.input(line, { target: { value: "proj" } });
  await screen.findByText("projects/");
  await fireEvent.keyDown(line, { key: "Enter" });

  expect(line.value).toBe("projects/");
  expect(
    screen.getByRole("button", { name: "Route" }).getAttribute("aria-busy"),
  ).toBeNull();

  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({
      path: expect.stringMatching(/^projects\//),
    });
  });
});

test("a blank leaf submits a path that ends in a slash", async () => {
  const transport = servingVault([]);

  drawAbout({ text: "Picker needs a trail" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox");
  await fireEvent.input(line, { target: { value: "drafts/" } });
  // In the tree, where the note is about to land, and nowhere else.
  expect(
    await within(section("place")).findAllByText(/picker-needs-a-trail\.md/),
  ).toHaveLength(1);
  await commit();

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({ path: "drafts/" });
  });
});

/**
 * The property deferred delivery rests on: a vault that is asleep must still be
 * routable, with the record made and the delivery deferred. Phase 1 is what
 * makes it honest — there is nothing to infer and nothing that needs inferring.
 */
test("an unreachable destination is still routable", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_OR_APPEND));
    }
    if (route.endsWith("/remembered")) {
      return json(200, { truncated: false, places: [] });
    }
    if (route.endsWith("/candidates")) {
      return json(200, {
        kind: "unreachable",
        detail: "the vault is not mounted",
      });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, { id: "r", item: "one", state: "pending", target: {} });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "notes/decisions.md" } });
  await screen.findByText("best effort");

  const commit = screen.getByRole("button", { name: "Route" });
  expect(held(commit)).toBe(false);
  expect(screen.queryByRole("alert")).toBeNull();

  await fireEvent.click(commit);
  await stayed();

  expect(await routed(transport)).toMatchObject({
    capability: "create-or-append",
    arguments: { path: "notes/decisions.md" },
  });
});

/** `browserFor` decides on the kind alone, so this one keeps Group/Option. */
test("a kind with no filesystem in it draws neither line nor tree", async () => {
  servingBrowsable(() => ({
    kind: "answered",
    entries: [{ label: "inbox", value: "inbox", scope: "inbox" }],
    truncated: false,
  }));

  draw();
  await choose(/Vault/);

  expect(await screen.findByText("inbox/")).toBeDefined();
  expect(screen.queryByRole("listbox", { name: "places" })).toBeNull();
});

/**
 * The browse behaves the way the typed line does, which is the whole point of
 * it: one field, the answer under it, narrowed as it is typed into, `⇥` to
 * finish a name and `↑↓⏎` to take one. What differs is that there are no
 * segments — the whole field is the filter.
 */
const CHANNELS = [
  { label: "Reading", value: "reading" },
  { label: "Reading Notes", value: "reading-notes" },
  { label: "Reading Room", value: "reading-room" },
  { label: "Field Recordings", value: "field-recordings" },
];

async function browsingChannels() {
  servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);
  return (await screen.findByLabelText("directory")) as HTMLInputElement;
}

/**
 * `⇥` on a prefix several answers share leaves what they agree on and no more,
 * so the next press is what walks them: pressing it four times is what a person
 * does about a name that shares its first letters with four others.
 */
test("walks what still matches on a second ⇥", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "read" } });
  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("reading");

  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("reading-notes");

  // Every one of them, not the first two over and over: completing again here
  // would put the shared prefix back and the third would be out of reach.
  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("reading-room");

  // Round again: three matched what was typed, and none is more the answer
  // than the others.
  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("reading");
});

/** The walk is against what was typed; the field is where its answers are put. */
test("keeps walking after typing again", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "read" } });
  await fireEvent.keyDown(field, { key: "Tab" });
  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("reading-notes");

  await fireEvent.input(field, { target: { value: "field" } });
  await fireEvent.keyDown(field, { key: "Tab" });

  expect(field.value).toBe("field-recordings");
});

test("walks the narrowed list and takes the one it landed on", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "read" } });
  await fireEvent.keyDown(field, { key: "ArrowDown" });
  await fireEvent.keyDown(field, { key: "ArrowDown" });
  await fireEvent.keyDown(field, { key: "Enter" });

  expect(field.value).toBe("reading-notes");
});

/** A reflex `⏎` on a half-typed name would send it, so only `⌘/ctrl+⏎` routes. */
test("enter never commits from the field, and mod-enter does", async () => {
  const transport = servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);

  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await fireEvent.input(field, { target: { value: "reading" } });
  await fireEvent.keyDown(field, { key: "Enter" });
  // A send marks the button busy before it awaits anything.
  expect(
    screen.getByRole("button", { name: "Route" }).getAttribute("aria-busy"),
  ).toBeNull();

  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/route",
    );
  });
});

/**
 * An account of two hundred channels is a wall of names nobody reads, so the
 * list starts as a sample and the field above is the way through it.
 */
test("draws a handful of a long answer, and the rest when asked", async () => {
  const many = Array.from({ length: 20 }, (_, index) => ({
    label: `channel ${index}`,
    value: `channel-${index}`,
  }));
  servingBrowsable(() => answered(many));
  draw();
  await choose(/Vault/);

  await screen.findByText("channel 0");
  expect(screen.getByText("channel 7")).toBeDefined();
  expect(screen.queryByText("channel 8")).toBeNull();

  await choose("12 more");

  expect(
    await within(section("place")).findAllByText("channel 19"),
  ).not.toHaveLength(0);
});

test("narrowing gets there without asking for the rest", async () => {
  const many = Array.from({ length: 20 }, (_, index) => ({
    label: `channel ${index}`,
    value: `channel-${index}`,
  }));
  servingBrowsable(() => answered(many));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("channel 0");

  await fireEvent.input(field, { target: { value: "channel 19" } });

  expect(
    await within(section("place")).findAllByText("channel 19"),
  ).not.toHaveLength(0);
  expect(screen.queryByRole("button", { name: /more/ })).toBeNull();
});

/** The walk reaches what is drawn and no further: a row the eye cannot see is nowhere to go. */
test("walks only what is drawn", async () => {
  const many = Array.from({ length: 20 }, (_, index) => ({
    label: `channel ${index}`,
    value: `channel-${index}`,
  }));
  servingBrowsable(() => answered(many));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("channel 0");

  await fireEvent.keyDown(field, { key: "ArrowUp" });
  await fireEvent.keyDown(field, { key: "Enter" });

  expect(field.value).toBe("channel-7");
});

/**
 * The ask still goes out; what the cache buys is that the wait is filled with
 * the answer from last time rather than with the asking mark.
 */
test("draws what it was told last time while it asks again", async () => {
  let held = (): void => {};
  const waiting = new Promise<void>((resolve) => {
    held = resolve;
  });
  let asks = 0;

  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "kanban" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_ASKABLE));
    }
    if (route.endsWith("/candidates")) {
      asks += 1;
      if (asks > 1) await waiting;
      return json(200, answered([{ label: "inbox", value: "inbox" }]));
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  const first = draw();
  await choose(/Vault/);
  await screen.findByText("inbox");
  cleanup();
  void first;

  // Second time round the answer never arrives, and the list is drawn anyway.
  draw();
  await choose(/Vault/);

  expect(await screen.findByText("inbox")).toBeDefined();
  const list = screen.getByRole("listbox", { name: "directory candidates" });
  expect(list.querySelector("[data-asking]")).toBeNull();
  held();
});

/**
 * A person reads titles and types one; the field is sent with the slug. Only at
 * the moment the line is done being typed — never on a keystroke.
 */
test("resolves a title typed to the value it stands for, on commit", async () => {
  const transport = servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Reading Notes" } });
  // Still what was typed: resolving here would take the field off a person
  // still writing.
  expect(field.value).toBe("Reading Notes");

  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({
      directory: "reading-notes",
    });
  });
});

/**
 * The gap that sent a half-typed title to are.na as a slug: `⇥` resolved it,
 * committing without pressing `⇥` did not.
 */
test("resolves enough of a title that only one channel still matches", async () => {
  const transport = servingBrowsable(
    () => answered(CHANNELS),
    CREATE_OFFERED_ONLY,
  );
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Field" } });
  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({
      directory: "field-recordings",
    });
  });
});

test("says so where nothing typed matches, rather than drawing nothing", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "zzz" } });

  expect(await screen.findByText("Nothing here matches.")).toBeDefined();
});

/** Backspacing out of an empty field gives the destination back, as the line does. */
test("gives the destination back from an empty field", async () => {
  const field = await browsingChannels();

  await fireEvent.keyDown(field, { key: "Backspace" });

  expect(await screen.findByRole("button", { name: /Vault/ })).toBeDefined();
});

test("the place line takes the caret when a destination is taken", async () => {
  servingVault([{ label: "notes", scope: "notes" }]);
  drawAbout({ text: "a note" });

  await choose(/Vault/);

  const place = await screen.findByRole("combobox", { name: "place" });
  expect(document.activeElement).toBe(place);
});

/** On a phone the caret raises the keyboard over the step it lands in. */
test("on a phone the place line leaves the caret alone", async () => {
  viewport(390);
  try {
    servingVault([{ label: "notes", scope: "notes" }]);
    drawAbout({ text: "a note" });

    await choose(/Vault/);

    const place = await screen.findByRole("combobox", { name: "place" });
    expect(document.activeElement).not.toBe(place);
  } finally {
    viewport(1024);
  }
});

/** A sentence out of a schema is not the composer's voice. */
test("draws no field description", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });
  await choose(/Vault/);

  await screen.findByRole("combobox", { name: "place" });
  expect(screen.queryByText(/relative to the vault/)).toBeNull();
});

/** `where` is the destination's own label, one step above. */
test("does not label the place with the destination step's word", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });
  await choose(/Vault/);

  await screen.findByRole("combobox", { name: "place" });
  expect(screen.queryByRole("combobox", { name: "Where" })).toBeNull();
});

/**
 * The heading an append would use is nothing to a note that does not exist yet.
 * An absent forecast is not knowing, and not knowing keeps the field.
 */
test("drops the field beside the line where it knows a new note is being made", async () => {
  servingVault([]);

  drawAbout({ text: "Picker needs a trail" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  expect(screen.getByLabelText("under")).toBeDefined();

  await fireEvent.input(line, { target: { value: "drafts/" } });
  await screen.findByText("+ drafts/");

  await vi.waitFor(() => {
    expect(screen.queryByLabelText("under")).toBeNull();
  });
});

test("keeps the field where the line would append to a note that is there", async () => {
  servingVault([{ label: "decisions.md", value: "decisions.md" }]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "decisions.md" } });

  await screen.findByText("append here");
  expect(screen.getByLabelText("under")).toBeDefined();
});

/** No forecast is no evidence, and a field is not dropped on none. */
test("keeps the field where the destination could not be asked at all", async () => {
  serving({
    description: describes(CREATE_OR_APPEND),
    candidates: () => ({ kind: "unreachable", detail: "not mounted" }),
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "drafts/" } });

  await screen.findByText("best effort");
  expect(screen.getByLabelText("under")).toBeDefined();
});

/** A destination that says where a field starts is answered: it starts there. */
test("draws a field's default and sends it", async () => {
  const transport = serving({ description: describes(CREATE_WITH_DEFAULT) });

  draw();
  await choose(/Vault/);

  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  await vi.waitFor(() => {
    expect(directory.value).toBe("inbox");
  });

  await commit();

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/route",
    );
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "inbox" },
  });
});

/** Typed over is typed over, including emptied: a default is where a field starts. */
test("keeps what is typed over a default", async () => {
  serving({ description: describes(CREATE_WITH_DEFAULT) });

  draw();
  await choose(/Vault/);

  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  await vi.waitFor(() => {
    expect(directory.value).toBe("inbox");
  });

  await fireEvent.input(directory, { target: { value: "" } });

  expect(directory.value).toBe("");
});

test("a destination slow to describe itself is named where its place will be", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    holding(`GET /v1/destinations/${VAULT}/description`);
    draw();
    await choose(/Vault/);

    await vi.waitFor(() => {
      expect(section("place").querySelector("[data-asking]")).not.toBeNull();
    });
    expect(screen.queryByText("Vault is slow to answer")).toBeNull();

    await vi.advanceTimersByTimeAsync(3000);
    expect(section("place").textContent).toContain("Vault is slow to answer");
  } finally {
    vi.useRealTimers();
  }
});

test("a browse being asked stands the mark where its entries will be", async () => {
  let answer!: (response: Response) => void;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "kanban" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_ASKABLE));
    }
    if (route.endsWith("/candidates")) {
      return new Promise<Response>((resolve) => (answer = resolve));
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const list = await screen.findByRole("listbox", {
    name: "directory candidates",
  });
  await vi.waitFor(() => {
    expect(asked().some((route) => route.endsWith("/candidates"))).toBe(true);
  });
  expect(list.querySelector("[data-asking]")).not.toBeNull();

  answer(
    json(200, {
      kind: "answered",
      entries: [{ label: "inbox", value: "inbox" }],
      truncated: false,
    }),
  );
  await screen.findByText("inbox");
  expect(list.querySelector("[data-asking]")).toBeNull();
});

const askedForHeadings = (transport: ReturnType<typeof pool>) =>
  sentTo(transport)
    .map((request) => new URL(request.url).searchParams)
    .filter((query) => query.get("field") === "heading");

test("offers the note's own headings once the line names the note", async () => {
  const transport = servingHeadings();

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });

  expect(screen.getByRole("combobox", { name: "under" })).toBeDefined();
  expect(document.activeElement).toBe(line);
  expect(askedForHeadings(transport)).toEqual([]);

  await fireEvent.input(line, { target: { value: "todo.md" } });
  await screen.findByText("append here");

  const list = await screen.findByRole("listbox", { name: "under candidates" });
  // Listed without being asked for: the note's headings are what there is to pick.
  expect(await within(list).findByText("## Templates")).toBeDefined();
  screen.getByRole("combobox", { name: "under" }).focus();
  await entry("## Templates");
  expect(askedForHeadings(transport).at(-1)?.get("given[path]")).toBe(
    "todo.md",
  );

  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({
      path: "todo.md",
      heading: "Templates",
    });
  });
});

test("keeps the heading typed where the destination cannot answer for it", async () => {
  const transport = servingHeadings(() => ({
    kind: "unreachable",
    detail: "not mounted",
  }));

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });
  await screen.findByText("append here");

  await fireEvent.input(screen.getByRole("combobox", { name: "under" }), {
    target: { value: "Later" },
  });

  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({
      path: "todo.md",
      heading: "Later",
    });
  });
});

/** What the pool says the note and heading last took, as the route page asks it. */
const lastTook = (value: string | undefined) => (asked: URLSearchParams) =>
  asked.get("field") === "at" && value !== undefined
    ? {
        truncated: false,
        places: [
          { value, uses: 1, lastAt: "2026-08-01T10:00:00.000Z" },
          {
            value: value === "first" ? "last" : "first",
            uses: 4,
            lastAt: "2026-07-01T10:00:00.000Z",
          },
        ],
      }
    : { truncated: false, places: [] };

const askedForFirstOrLast = (transport: ReturnType<typeof pool>) =>
  sentTo(transport)
    .map((request) => new URL(request.url).searchParams)
    .filter((query) => query.get("field") === "at");

const firstOrLast = () =>
  screen.findByRole("radiogroup", { name: "first or last" });
const chosenOf = (group: HTMLElement) =>
  within(group)
    .getAllByRole("radio")
    .find((one) => one.getAttribute("aria-checked") === "true")
    ?.textContent?.trim();

test("draws first or last beside the heading, last until told otherwise", async () => {
  const transport = servingHeadings();

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });
  await screen.findByText("append here");

  const group = await firstOrLast();
  expect(chosenOf(group)).toBe("last");
  expect(screen.queryByRole("radiogroup", { name: "at" })).toBeNull();

  await fireEvent.click(within(group).getByRole("radio", { name: "first" }));
  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({
      path: "todo.md",
      at: "first",
    });
  });
});

test("starts on what the note and heading last took", async () => {
  const transport = servingHeadings(undefined, lastTook("first"));

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });
  await screen.findByText("append here");
  await fireEvent.input(screen.getByRole("combobox", { name: "under" }), {
    target: { value: "Templates" },
  });

  const group = await firstOrLast();
  await vi.waitFor(() => {
    expect(chosenOf(group)).toBe("first");
  });
  const query = askedForFirstOrLast(transport).at(-1);
  expect(query?.get("given[path]")).toBe("todo.md");
  expect(query?.get("given[heading]")).toBe("Templates");

  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({
      heading: "Templates",
      at: "first",
    });
  });
});

test("asks of the whole note where no heading is given", async () => {
  const transport = servingHeadings(undefined, lastTook("first"));

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });

  await vi.waitFor(() => {
    expect(askedForFirstOrLast(transport).at(-1)?.get("given[heading]")).toBe(
      "",
    );
  });
});

test("keeps first or last as it was chosen, whatever the note last took", async () => {
  let answer: (value: Record<string, unknown>) => void = () => undefined;
  let asks = 0;
  const transport = servingHeadings(undefined, (asked) => {
    if (asked.get("field") !== "at") return { truncated: false, places: [] };
    asks += 1;
    return asks === 1
      ? new Promise((resolve) => (answer = resolve))
      : lastTook("first")(asked);
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });
  await vi.waitFor(() => {
    expect(askedForFirstOrLast(transport)).toHaveLength(1);
  });

  const group = await firstOrLast();
  await fireEvent.click(within(group).getByRole("radio", { name: "first" }));
  await fireEvent.click(within(group).getByRole("radio", { name: "last" }));
  answer(lastTook("first")(new URLSearchParams({ field: "at" })));

  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toMatchObject({ at: "last" });
  });
  expect(chosenOf(group)).toBe("last");
});

test("counts a later record holding no first or last as last", async () => {
  servingHeadings(undefined, (asked) => {
    if (asked.get("field") === "at") return lastTook("first")(asked);
    return asked.get("field") === "path" && asked.get("given[at]") === ""
      ? {
          truncated: false,
          places: [
            { value: "todo.md", uses: 1, lastAt: "2026-09-01T10:00:00.000Z" },
          ],
        }
      : { truncated: false, places: [] };
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });

  const group = await firstOrLast();
  await new Promise((settled) => setTimeout(settled, 600));
  expect(chosenOf(group)).toBe("last");
});

test("starts on what another capability last filed into the same note and heading", async () => {
  const transport = serving({
    description: describes(
      CREATE_OR_APPEND_HEADED,
      capability("append", {
        path: { ...ASKABLE, title: "note", "x-notemap-path": true },
        heading: { ...ASKABLE, title: "under" },
        at: { type: "string", enum: ["first", "last"], default: "last" },
      }),
    ),
    candidates: (asked) =>
      answered(
        asked.get("field") === "heading"
          ? []
          : [{ label: "todo.md", value: "todo.md" }],
      ),
    remembered: (asked) =>
      asked.get("capability") === "append"
        ? lastTook("first")(asked)
        : { truncated: false, places: [] },
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });

  await screen.findByText("append here");

  const group = await firstOrLast();
  await vi.waitFor(() => {
    expect(chosenOf(group)).toBe("first");
  });
  expect(
    new Set(askedForFirstOrLast(transport).map((one) => one.get("capability"))),
  ).toEqual(new Set(["append", "create-or-append"]));
});
