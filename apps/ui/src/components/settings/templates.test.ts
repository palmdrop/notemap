import { fireEvent, render, screen } from "@testing-library/svelte";
import Reading from "$lib/command/reading.fixture.svelte";
import { live, taking } from "$testing/command";
import { beforeEach, expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { online } from "$testing/dom";
import { asked, pool, sent } from "$testing/pool";
import Templates from "./Templates.svelte";
import { address } from "$testing/address.svelte";
import { follow } from "$testing/router";

vi.mock("$app/state", () => import("$testing/address.svelte"));
vi.mock("$app/navigation", () => import("$testing/router"));

follow();
beforeEach(() => {
  address.path = "/settings/templates";
});

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";
const RESEARCH = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a80";

const CREATE = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string" },
      folder: { type: "string", enum: ["create", "require"] },
    },
  },
};

/** A place, then the switches a markdown kind draws after it, as the kind declares them. */
const CREATE_WITH_SWITCHES = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string" },
      frontmatter: {
        type: "string",
        enum: ["full", "none"],
        default: "none",
        "x-notemap-inherits": true,
      },
      hashtags: {
        type: "boolean",
        default: false,
        "x-notemap-inherits": true,
      },
      triggerTags: {
        type: "boolean",
        title: "trigger tags",
        "x-notemap-when": [
          { field: "frontmatter", is: ["full"] },
          { field: "hashtags", is: [true] },
        ],
      },
    },
  },
};

/** The markdown kind's `create`, its path split into folders and the leaf. */
const CREATE_SPLIT = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    properties: {
      directory: { type: "string", "x-notemap-path": "folders" },
      filename: { type: "string", "x-notemap-path": "leaf" },
    },
  },
};

function aDestination(overrides: Record<string, unknown> = {}) {
  return {
    id: VAULT,
    name: "Vault",
    kind: "filesystem",
    settings: { root: "~/notes" },
    retired: false,
    ...overrides,
  };
}

function aTemplate(overrides: Record<string, unknown> = {}) {
  return {
    id: RESEARCH,
    name: "research",
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research/{{captured_at}}" },
    folder: "create",
    triggerTag: "route/research",
    fired: { records: 4, lastAt: "2026-09-05T10:00:00.000Z" },
    ...overrides,
  };
}

function serving(
  templates: readonly Record<string, unknown>[],
  report: Record<string, unknown> = { kind: "fits" },
  destinations: readonly Record<string, unknown>[] = [aDestination()],
  capabilities: readonly Record<string, unknown>[] = [CREATE],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: destinations });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: templates });
    }
    if (route.endsWith("/report")) return json(200, report);
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities });
    }
    if (route === "POST /v1/templates") return json(201, aTemplate());
    if (route === `DELETE /v1/templates/${RESEARCH}`) {
      return new Response(null, { status: 204 });
    }
    if (route === `PATCH /v1/templates/${RESEARCH}`) {
      return json(200, aTemplate({ name: "reading" }));
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** A template, and the form for a new one, each open on a page of its own. */
const open = async (name: string | RegExp) => {
  const found = await vi.waitFor(
    () =>
      screen.queryByRole("link", { name }) ??
      screen.queryByRole("radio", { name }) ??
      screen.getByRole("button", { name }),
  );
  return fireEvent.click(found);
};

/** A link, waited for: a held action is a button until what it waits on is read. */
const go = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole("link", { name }));

/** What a fact says, read off its own label: two facts may hold one word. */
const said = async (fact: string) =>
  (await screen.findByText(fact)).nextElementSibling?.textContent
    ?.replace(/\s+/g, " ")
    .trim();

test("draws each template with its tag, its place and what it last answered", async () => {
  serving([aTemplate()]);

  render(Templates);

  await screen.findByRole("link", { name: "research" });
  expect(await screen.findByTitle("research/ in Vault")).toBeTruthy();
  await vi.waitFor(() => {
    expect(asked()).toContain(`GET /v1/templates/${RESEARCH}/report`);
  });

  await open(/research/);
  expect(await said("tag")).toContain("#route/research");
});

test("draws a place split into folders and a leaf as one path", async () => {
  serving(
    [
      aTemplate({
        arguments: { directory: "research", filename: "{{captured_at}}.md" },
      }),
    ],
    { kind: "fits" },
    [aDestination()],
    [CREATE_SPLIT],
  );

  render(Templates);

  expect(await screen.findByTitle("research/ in Vault")).toBeTruthy();
});

test("asks each row for its own report, and asks a settled one once", async () => {
  serving([aTemplate(), aTemplate({ id: "second", name: "daily" })]);

  render(Templates);

  await vi.waitFor(() => {
    expect(asked().filter((each) => each.endsWith("/report"))).toEqual([
      `GET /v1/templates/${RESEARCH}/report`,
      "GET /v1/templates/second/report",
    ]);
  });

  // Settled answers are not asked again, however often the list redraws.
  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(asked().filter((each) => each.endsWith("/report")).length).toBe(2);
});

test("a template whose destination is gone leads with that and offers repointing", async () => {
  serving([aTemplate({ destination: "deleted" })], { kind: "stranded" });

  render(Templates);

  await screen.findByText(/Does nothing until repointed\./);
  await open(/research/);
  // Repointing is an ordinary edit of the destination field; there is no
  // special repair beyond it.
  expect(await screen.findByRole("link", { name: "Edit" })).toBeTruthy();
});

test("a destination that cannot be asked draws no alarm", async () => {
  serving([aTemplate()], { kind: "unreachable", detail: "ECONNREFUSED" });

  render(Templates);

  const said = await screen.findByText("not reachable");
  expect(said.className).not.toContain("text-danger");
});

test("a missing folder is drawn as a thing to act on, and named", async () => {
  serving([aTemplate({ folder: "require" })], {
    kind: "folder-missing",
    folder: "research/",
  });

  render(Templates);

  const said = await screen.findByText(/research\/ missing/);
  expect(said.className).toContain("text-danger");
});

test("opening one says what it does, into what, and how much it has", async () => {
  serving([aTemplate()]);

  render(Templates);
  await open(/research/);

  // By the fact it sits under: `create` is the capability here and a folder
  // mode two rows down, and a bare text query cannot tell them apart.
  expect(await said("action")).toBe("new note");
  expect(screen.getByText(/4 times/)).toBeTruthy();
});

test("makes one from the form, and the arguments are typed as patterns", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Research links" },
  });
  await fireEvent.input(screen.getByLabelText("trigger tag"), {
    target: { value: "research" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research/{{captured_at}}" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Research links",
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research/{{captured_at}}" },
    folder: "create",
    triggerTag: "route/research",
  });
});

test("says what the pool refused about a pattern, where it was typed", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [] });
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "POST /v1/templates") {
      return json(422, {
        error: { code: "unknown-pattern-field", field: "captured" },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Research" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research/{{captured}}" },
  });
  await open("Save");

  expect(await screen.findByText(/there is no "captured"/)).toBeTruthy();
});

test("a template with no name is not sent, and the field says why", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research" },
  });

  expect(screen.getByText("a template needs a name")).toBeTruthy();
  const save = screen.getByRole("button", { name: "Save" });
  expect(save.getAttribute("aria-disabled")).toBe("true");
  await fireEvent.click(save);
  expect(asked()).not.toContain("POST /v1/templates");

  await fireEvent.input(screen.getByLabelText("name"), {
    target: { value: "  " },
  });
  expect(screen.getByText("a template needs a name")).toBeTruthy();

  await fireEvent.input(screen.getByLabelText("name"), {
    target: { value: "Research" },
  });
  expect(screen.queryByText("a template needs a name")).toBeNull();
  expect(
    screen.getByRole("button", { name: "Save" }).getAttribute("aria-disabled"),
  ).toBeNull();
});

test("a trigger tag left at its namespace is no tag, and saves without one", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Research" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Research",
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research" },
    folder: "create",
  });
});

test("the edit form holds under a click on its label", async () => {
  serving([aTemplate()]);

  render(Templates);
  await open(/research/);
  await open("Edit");

  const form = await screen.findByRole("textbox", { name: "name" });
  await fireEvent.click(screen.getByText("trigger tag (optional)"));
  expect(screen.getByRole("textbox", { name: "name" })).toBe(form);

  await open("Cancel");
  expect(screen.queryByRole("textbox", { name: "name" })).toBeNull();
});

test("deleting asks in a dialog, and says what a record keeps", async () => {
  serving([aTemplate()]);

  render(Templates);
  await open(/research/);
  await open(/^Delete…/);

  expect(
    await screen.findByText(/Records made from it keep resolving/),
  ).toBeTruthy();

  await open("Delete");
  await vi.waitFor(() => {
    expect(asked()).toContain(`DELETE /v1/templates/${RESEARCH}`);
  });
});

test("says templates can be read but not changed while the pool is away", async () => {
  serving([aTemplate()]);
  online(false);

  render(Templates);

  expect(
    await screen.findByText(/Templates can be read but not changed\./),
  ).toBeTruthy();
  online(true);
});

/**
 * A destination whose places are a fixed set, and which has no folders at all.
 * The form is built from what the capability published, so none of this is a
 * case the shell was told about.
 */
const ADD_CARD = {
  name: "add-card",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["column"],
    properties: {
      column: { type: "string", enum: ["reading", "done"] },
      title: { type: "string" },
    },
  },
};

function servingBoard(templates: readonly Record<string, unknown>[] = []) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "board" })] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: templates });
    }
    if (route.endsWith("/report")) return json(200, { kind: "fits" });
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [ADD_CARD] });
    }
    if (route === "POST /v1/templates") return json(201, aTemplate());
    return json(404, { error: { code: "unknown-route" } });
  });
}

test("a field the schema fixes is chosen rather than typed", async () => {
  servingBoard();

  render(Templates);
  await go("Add a template");

  // The values the capability declared, offered; and no box to mistype one in.
  expect(await screen.findByRole("radio", { name: "reading" })).toBeTruthy();
  expect(screen.getByRole("radio", { name: "done" })).toBeTruthy();
  expect(screen.queryByRole("textbox", { name: "column" })).toBeNull();

  // A field the schema leaves open is still typed, patterns and all.
  expect(screen.getByLabelText("title")).toBeTruthy();
});

test("a capability with no folders is offered no folder mode", async () => {
  servingBoard();

  render(Templates);
  await go("Add a template");

  await screen.findByRole("radio", { name: "reading" });
  expect(screen.queryByRole("button", { name: /^establish/ })).toBeNull();
  expect(screen.queryByText("if missing")).toBeNull();
});

test("saves what was chosen, and says create where there are no folders", async () => {
  servingBoard();

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Reading list" },
  });
  await open("reading");
  await fireEvent.input(screen.getByLabelText("title"), {
    target: { value: "{{captured_at}}" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Reading list",
    destination: VAULT,
    capability: "add-card",
    arguments: { column: "reading", title: "{{captured_at}}" },
    folder: "create",
  });
});

/**
 * The three modes were drawn with the prop that says an option cannot be taken,
 * so every one of them was disabled and the mode was whatever it started as.
 */
test("the folder mode is chosen rather than only read", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Research links" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research" },
  });
  await fireEvent.click(screen.getByRole("radio", { name: /^Make it once/ }));
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Research links",
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research" },
    folder: "establish",
  });
});

/** The same fields twice, one settled and one being changed, contradict each other. */
test("editing draws the form alone, not the template beside it", async () => {
  serving([aTemplate()]);

  render(Templates);
  await open(/research/);
  expect(await said("action")).toBe("new note");

  await open("Edit");

  // A fact the form has no counterpart for; `action` and `folder` are both
  // words the form uses too.
  expect(screen.queryByText("used")).toBeNull();
  expect(screen.queryByRole("button", { name: "delete" })).toBeNull();
  expect(await screen.findByLabelText("name")).toBeTruthy();
});

test("draws a board template's place without knowing what a place is", async () => {
  servingBoard([
    aTemplate({
      capability: "add-card",
      arguments: { column: "reading", title: "{{captured_at}}" },
    }),
  ]);

  render(Templates);

  // Every string the arguments hold, in the order the destination declared
  // them — never a field name this shell had to be told, nor a pattern still
  // to be filled.
  await screen.findByText(/^reading in /);
});

/**
 * A destination whose places are neither a path nor a fixed set: a list only
 * the account can answer, picked from rather than created, and flat. The form
 * asks the destination and offers what came back, and the field stays typable
 * because a template's value may be a pattern.
 */
const PUBLISH = {
  name: "publish",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["channel"],
    properties: {
      channel: {
        type: "string",
        title: "channel",
        "x-notemap-candidates": true,
        "x-notemap-offered-only": true,
      },
    },
  },
};

function servingChannels(
  entries: readonly Record<string, unknown>[],
  templates: readonly Record<string, unknown>[] = [],
  /** What the destination names for a value its own page never listed. */
  offPage: readonly Record<string, unknown>[] = [],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "arena" })] });
    }
    if (route === "GET /v1/templates") return json(200, { values: templates });
    if (route.endsWith("/named")) {
      const held = new URL(request.url).searchParams.get("value");
      const found = [...entries, ...offPage].find(
        (each) => each["durable"] === held || each["value"] === held,
      );
      return json(200, {
        kind: "answered",
        ...(found === undefined ? {} : { entry: found }),
      });
    }
    if (route.endsWith("/candidates")) {
      return json(200, { kind: "answered", entries, truncated: true });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [PUBLISH] });
    }
    if (route === "POST /v1/templates") return json(201, aTemplate());
    return json(404, { error: { code: "unknown-route" } });
  });
}

test("asks the destination what a browsable field could hold, and offers it", async () => {
  servingChannels([
    { label: "reading", value: "reading" },
    { label: "field recordings", value: "field-recordings" },
  ]);

  render(Templates);
  await go("Add a template");

  // Rows rather than buttons now, as the typed line's are, so `↑↓` can walk
  // them without moving focus off the field.
  await screen.findByText("reading");
  expect(screen.getByText("field recordings")).toBeTruthy();
});

test("taking one fills the field, and the field is still typed into", async () => {
  servingChannels([{ label: "reading", value: "reading" }]);

  render(Templates);
  await go("Add a template");
  await fireEvent.mouseDown(await screen.findByText("reading"));

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  expect(field.value).toBe("reading");

  // A place that has to be picked from what is there and one that has to be
  // written are the same field: a template's value may hold a pattern.
  await fireEvent.input(field, { target: { value: "{{source}}" } });
  expect(field.value).toBe("{{source}}");
});

const READING = { label: "Reading", value: "reading", durable: "12345" };

/**
 * A template fires on a tag for months, and an are.na slug does not survive a
 * retitle — so the browse hands this form the name that does, and the line goes
 * on reading the name the person picked.
 */
test("takes the form of a value that survives a rename", async () => {
  servingChannels([READING]);

  render(Templates);
  await go("Add a template");
  await fireEvent.mouseDown(await screen.findByText("Reading"));

  expect((await screen.findByLabelText("channel")) as HTMLInputElement).toEqual(
    expect.objectContaining({ value: "Reading" }),
  );

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Reading list" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({ arguments: { channel: "12345" } }),
  );
});

/** Typed rather than taken, and it lands on the same lasting name. */
test("resolves a title typed to the form that survives a rename", async () => {
  servingChannels([READING]);

  render(Templates);
  await go("Add a template");
  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  // The answer has to be in before a title can be resolved against it.
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Read" } });
  await fireEvent.blur(field);
  expect(field.value).toBe("Reading");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Reading list" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({ arguments: { channel: "12345" } }),
  );
});

/**
 * What the ID cost before it was read back: a template saved months ago drew
 * `12345`, and nothing on the form said which channel that was.
 */
test("reads a saved id back as the name the destination knows it by", async () => {
  servingChannels(
    [READING],
    [aTemplate({ capability: "publish", arguments: { channel: "12345" } })],
  );

  render(Templates);
  await open(/research/);
  await open("Edit");

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await vi.waitFor(() => expect(field.value).toBe("Reading"));
});

const GROUP = { label: "Group notes", value: "group-notes", durable: "99999" };

/**
 * A browse answers one page — are.na's does, on purpose — so an account with
 * more channels than that has the held one outside it. Reading the page alone
 * would put the ID back on the form for exactly the accounts big enough to
 * have wanted it gone.
 */
test("asks what a channel outside the answered page is called", async () => {
  servingChannels(
    [READING],
    [aTemplate({ capability: "publish", arguments: { channel: "99999" } })],
    [GROUP],
  );

  render(Templates);
  await open(/research/);
  await open("Edit");

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await vi.waitFor(() => expect(field.value).toBe("Group notes"));

  expect(asked()).toContain(`GET /v1/destinations/${VAULT}/named`);
});

/** The page already answers for it, so nothing is asked a second time. */
test("asks nothing where the answered page already names it", async () => {
  servingChannels(
    [READING],
    [aTemplate({ capability: "publish", arguments: { channel: "12345" } })],
  );

  render(Templates);
  await open(/research/);
  await open("Edit");

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await vi.waitFor(() => expect(field.value).toBe("Reading"));

  expect(asked()).not.toContain(`GET /v1/destinations/${VAULT}/named`);
});

/**
 * Nothing names it on the page or off it, so it stands as written — which is
 * what a channel typed by hand looks like, and it delivers perfectly well.
 */
test("leaves a handle nothing answers for exactly as it was saved", async () => {
  servingChannels(
    [READING],
    [aTemplate({ capability: "publish", arguments: { channel: "67890" } })],
  );

  render(Templates);
  await open(/research/);
  await open("Edit");

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await screen.findByText("Reading");
  expect(field.value).toBe("67890");
});

/**
 * A slug is the name a person can actually get hold of — it is in the channel's
 * own URL, where the numeric id is not. For a channel outside the answered page
 * the browse cannot resolve one, so the destination is asked, and the field
 * takes the form that survives a rename.
 */
test("resolves a slug typed for a channel the browse never listed", async () => {
  const GROUP = {
    label: "Group notes",
    value: "group-notes",
    durable: "99999",
  };
  servingChannels([READING], [], [GROUP]);

  render(Templates);
  await go("Add a template");
  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "group-notes" } });
  await fireEvent.blur(field);
  await vi.waitFor(() => expect(field.value).toBe("Group notes"));

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Group" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({ arguments: { channel: "99999" } }),
  );
});

/** The list draws pool state and asks nothing, so it learned this by browsing. */
test("draws a saved template's channel by name in the list", async () => {
  servingChannels(
    [READING],
    [aTemplate({ capability: "publish", arguments: { channel: "12345" } })],
  );

  render(Templates);
  await vi.waitFor(() => expect(screen.getByText(/^Reading in /)).toBeTruthy());
  expect(screen.queryByText("12345")).toBeNull();
});

/**
 * `⇥` completes to the one name, and pressing it again walks the rest —
 * the field taking each lasting form while the line goes on reading titles.
 */
test("walks the channels a typed name still matches, in names", async () => {
  const RE_READ = { label: "Rereading", value: "rereading", durable: "22222" };
  servingChannels([READING, RE_READ]);

  render(Templates);
  await go("Add a template");
  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await screen.findByText("Rereading");

  await fireEvent.input(field, { target: { value: "Re" } });
  // Both agree as far as `Re`, so the first press has nothing to add and the
  // walk starts here.
  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("Reading");

  await fireEvent.keyDown(field, { key: "Tab" });
  expect(field.value).toBe("Rereading");

  // Both are still drawn: the eye and the keyboard walk the one list.
  expect(screen.getByText("Reading")).toBeTruthy();

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Reading list" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({ arguments: { channel: "22222" } }),
  );
});

/** An answer is one page of what a destination holds, and a group channel is not in it. */
test("keeps a channel the browse never mentioned exactly as it was typed", async () => {
  servingChannels([READING]);

  render(Templates);
  await go("Add a template");
  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "67890" } });
  await fireEvent.blur(field);

  expect(field.value).toBe("67890");
});

/**
 * A channel is joined, not made: a pattern expanded into the field would name a
 * channel nobody has, so the vocabulary is not offered beside it.
 */
test("offers no patterns where every typed field may hold only what is offered", async () => {
  servingChannels([{ label: "reading", value: "reading" }]);

  render(Templates);
  await go("Add a template");
  await screen.findByLabelText("channel");

  expect(screen.queryByText(/\{\{captured_at\}\}/)).toBeNull();
});

/** Under the place it is for, not under whatever switches follow it. */
test("offers what a place can be named from, in words, under the last field one can be written into", async () => {
  serving([], { kind: "fits" }, [aDestination()], [CREATE_WITH_SWITCHES]);

  render(Templates);
  await go("Add a template");
  const place = await screen.findByLabelText("directory");
  const vocabulary = screen.getByRole("button", { name: "+ date" });
  expect(screen.queryByText(/\{\{captured_at\}\}/)).toBeNull();

  await fireEvent.click(
    screen.getByRole("button", { name: "+ the item's words" }),
  );
  expect((place as HTMLInputElement).value).toBe("{{item}}");

  expect(
    place.compareDocumentPosition(vocabulary) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const frontmatter = screen.getByRole("radio", { name: "full" });
  expect(
    vocabulary.compareDocumentPosition(frontmatter) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

/** What the destination's setting says is what an untouched argument comes out as. */
test("marks what an argument inherits, and offers what that makes meaningful", async () => {
  serving(
    [],
    { kind: "fits" },
    [aDestination({ settings: { root: "~/notes", frontmatter: "full" } })],
    [CREATE_WITH_SWITCHES],
  );

  render(Templates);
  await go("Add a template");
  await screen.findByLabelText("directory");

  // What it inherits is drawn as picked, with no mark of its own.
  const full = await screen.findByRole("radio", { name: "full" });
  expect(full.getAttribute("aria-checked")).toBe("true");
  expect(screen.getByText("trigger tags")).toBeTruthy();
});

/** A conditional argument is neither drawn nor saved while its condition does not hold. */
test("hides a conditional argument and saves nothing for it", async () => {
  serving([], { kind: "fits" }, [aDestination()], [CREATE_WITH_SWITCHES]);

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Research links" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "research" },
  });

  expect(screen.queryByText("trigger tags")).toBeNull();
  const [hashtagsYes] = screen.getAllByRole("radio", { name: /^yes/ });
  await fireEvent.click(hashtagsYes as HTMLElement);
  expect(await screen.findByText("trigger tags")).toBeTruthy();

  const [, triggerYes] = screen.getAllByRole("radio", { name: /^yes/ });
  await fireEvent.click(triggerYes as HTMLElement);
  // Turning the switch off again takes the argument it made meaningful with it.
  const [hashtagsNo] = screen.getAllByRole("radio", { name: "no" });
  await fireEvent.click(hashtagsNo as HTMLElement);
  expect(screen.queryByText("trigger tags")).toBeNull();
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Research links",
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research", hashtags: false },
    folder: "create",
  });
});

test("a destination that cannot be asked leaves the field typable", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "arena" })] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [] });
    if (route.endsWith("/candidates")) {
      return json(200, { kind: "unreachable", detail: "ECONNREFUSED" });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [PUBLISH] });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  render(Templates);
  await go("Add a template");

  const field = (await screen.findByLabelText("channel")) as HTMLInputElement;
  await fireEvent.input(field, { target: { value: "reading" } });
  expect(field.value).toBe("reading");
});

/** As the file kinds declare it, beside a capability that writes a note. */
const PLACE_ASSETS = {
  name: "place-assets",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    "x-notemap-carries": "assets",
    properties: {
      directory: { type: "string", "x-notemap-path": "folders" },
      folder: { type: "string", enum: ["create", "require"] },
    },
  },
};

test("offers the attachments alone under output, not under action", async () => {
  serving([], { kind: "fits" }, [aDestination()], [CREATE, PLACE_ASSETS]);

  render(Templates);
  await go("Add a template");

  const everything = await screen.findByRole("radio", { name: "Everything" });
  expect(everything.getAttribute("aria-checked")).toBe("true");
  // The carrier is offered under output alone, never as an action.
  expect(screen.getByRole("radio", { name: "new note" })).toBeTruthy();
  expect(screen.queryByRole("radio", { name: "attachments only" })).toBeNull();

  await open("Attachments only");
  expect(screen.queryByText("action")).toBeNull();
  expect(screen.queryByRole("radio", { name: "new note" })).toBeNull();
});

test("saves a template that places the attachments alone", async () => {
  serving([], { kind: "fits" }, [aDestination()], [CREATE, PLACE_ASSETS]);

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Library" },
  });
  await open("Attachments only");
  await fireEvent.input(screen.getByLabelText("directory"), {
    target: { value: "library" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Library",
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
    folder: "create",
  });
});

const APPEND_PATH = {
  name: "append",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    properties: { path: { type: "string", "x-notemap-path": true } },
  },
};

test("everything gives back the action held before attachments only", async () => {
  serving(
    [],
    { kind: "fits" },
    [aDestination()],
    [CREATE, APPEND_PATH, PLACE_ASSETS],
  );

  render(Templates);
  await go("Add a template");

  await open("append");
  await open("Attachments only");
  await open("Everything");

  const append = await screen.findByRole("radio", { name: "append" });
  expect(append.getAttribute("aria-checked")).toBe("true");
});

test("a kind with no other capability draws no output", async () => {
  serving([], { kind: "fits" }, [aDestination()], [PLACE_ASSETS]);

  render(Templates);
  await go("Add a template");

  await screen.findByRole("radio", { name: "attachments only" });
  expect(screen.queryByRole("radio", { name: "Everything" })).toBeNull();
});

test("an opened template placing the attachments alone says so under output", async () => {
  serving(
    [
      aTemplate({
        capability: "place-assets",
        arguments: { directory: "library" },
      }),
    ],
    { kind: "fits" },
    [aDestination()],
    [CREATE, PLACE_ASSETS],
  );

  render(Templates);
  await open(/research/);

  await vi.waitFor(async () => {
    expect(await said("action")).toBe("attachments only");
  });
});

/** The markdown kinds' one-line place: a whole path, browsed level by level. */
const CREATE_OR_APPEND = {
  name: "create-or-append",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["path"],
    properties: {
      path: {
        type: "string",
        title: "place",
        "x-notemap-path": true,
        "x-notemap-candidates": true,
      },
    },
  },
};

const VAULT_TREE: Record<string, readonly Record<string, unknown>[]> = {
  "": [
    { label: "inbox", scope: "inbox" },
    { label: "projects", scope: "projects" },
  ],
  projects: [
    { label: "garden", scope: "projects/garden" },
    { label: "notemap", scope: "projects/notemap" },
  ],
  "projects/notemap": [{ label: "todo.md", value: "projects/notemap/todo.md" }],
};

function servingVault() {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [] });
    if (route.endsWith("/candidates")) {
      const scope = new URL(request.url).searchParams.get("scope") ?? "";
      const entries = VAULT_TREE[scope];
      return json(
        200,
        entries === undefined
          ? { kind: "answered", entries: [], truncated: false }
          : { kind: "answered", entries, truncated: false },
      );
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
    }
    if (route === "POST /v1/templates") return json(201, aTemplate());
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** As the markdown kinds declare it: the heading an append goes under, asked of the note. */
const CREATE_OR_APPEND_UNDER = {
  ...CREATE_OR_APPEND,
  argumentsSchema: {
    ...CREATE_OR_APPEND.argumentsSchema,
    properties: {
      ...CREATE_OR_APPEND.argumentsSchema.properties,
      heading: {
        type: "string",
        title: "heading",
        "x-notemap-candidates": true,
        "x-notemap-candidates-given": ["path"],
      },
    },
  },
};

const place = async () =>
  (await screen.findByLabelText("place")) as HTMLInputElement;

test("a path field is the typed line, and ⇥ finishes a folder with its slash", async () => {
  servingVault();

  render(Templates);
  await go("Add a template");
  await screen.findByText("projects/");

  await fireEvent.input(await place(), { target: { value: "pro" } });
  await vi.waitFor(() => {
    expect(screen.queryByText("inbox/")).toBeNull();
  });
  await fireEvent.keyDown(await place(), { key: "Tab" });
  expect((await place()).value).toBe("projects/");

  await fireEvent.input(await place(), { target: { value: "projects/no" } });
  await screen.findByText("notemap/");
  await fireEvent.keyDown(await place(), { key: "Tab" });
  expect((await place()).value).toBe("projects/notemap/");
});

test("taking a folder writes it to the line and draws what is in it", async () => {
  servingVault();

  render(Templates);
  await go("Add a template");
  await fireEvent.mouseDown(await screen.findByText("projects/"));

  expect((await place()).value).toBe("projects/");
  await screen.findByText("notemap/");

  await fireEvent.mouseDown(screen.getByText("notemap/"));
  expect((await place()).value).toBe("projects/notemap/");
});

test("the line holds a pattern, and saves it as typed", async () => {
  servingVault();

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Journal" },
  });
  await fireEvent.input(await place(), {
    target: { value: "journal/{{captured_at:month}}/{{item}}.md" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      arguments: { path: "journal/{{captured_at:month}}/{{item}}.md" },
    }),
  );
});

test("the form puts the caret in its name, not in the place", async () => {
  servingVault();

  render(Templates);
  await go("Add a template");
  await screen.findByText("projects/");

  expect(document.activeElement).toBe(screen.getByLabelText("name"));
});

test("a browsable field leaves the caret in the name too", async () => {
  servingChannels([{ label: "reading", value: "reading" }]);

  render(Templates);
  await go("Add a template");
  await screen.findByText("reading");

  expect(document.activeElement).toBe(screen.getByLabelText("name"));
});

/** The note's headings, once the line names a note, and only while the field is typed into. */
test("offers a note's headings under the place without being asked", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [] });
    if (route.endsWith("/candidates")) {
      const query = new URL(request.url).searchParams;
      if (query.get("field") === "heading") {
        return json(200, {
          kind: "answered",
          entries: [{ label: "## Next", value: "Next" }],
          truncated: false,
        });
      }
      const entries = VAULT_TREE[query.get("scope") ?? ""] ?? [];
      return json(200, { kind: "answered", entries, truncated: false });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [CREATE_OR_APPEND_UNDER],
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  render(Templates);
  await go("Add a template");
  await fireEvent.input(await place(), {
    target: { value: "projects/notemap/todo.md" },
  });

  const under = await screen.findByLabelText("heading");
  await fireEvent.mouseDown(await screen.findByText("## Next"));
  expect((under as HTMLInputElement).value).toBe("Next");
});

test("asks for a field each time, under a label, leaving it without a default", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Projects" },
  });
  await open("ask directory each time");
  expect(
    screen
      .getByRole("button", { name: "ask directory each time" })
      .getAttribute("aria-pressed"),
  ).toBe("true");
  expect(screen.getByLabelText("directory").getAttribute("placeholder")).toBe(
    "no default",
  );
  await fireEvent.input(await screen.findByLabelText("directory label"), {
    target: { value: "project" },
  });
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual({
    name: "Projects",
    destination: VAULT,
    capability: "create",
    arguments: {},
    asked: { directory: { label: "project" } },
    folder: "create",
  });
});

test("saves what an asked field holds as its default", async () => {
  serving([]);

  render(Templates);
  await go("Add a template");

  await fireEvent.input(await screen.findByLabelText("name"), {
    target: { value: "Projects" },
  });
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await open("ask directory each time");
  expect(screen.queryByText("no default")).toBeNull();
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/templates");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      arguments: { directory: "inbox" },
      asked: { directory: {} },
    }),
  );
});

test("an edit that stops asking says so, rather than leaving it as it was", async () => {
  serving([
    aTemplate({ asked: { directory: { label: "project" } }, arguments: {} }),
  ]);

  render(Templates);
  await open(/research/);
  await open("Edit");
  expect(
    ((await screen.findByLabelText("directory label")) as HTMLInputElement)
      .value,
  ).toBe("project");

  await open("ask directory each time");
  expect(screen.queryByLabelText("directory label")).toBeNull();
  await open("Save");

  await vi.waitFor(() => {
    expect(asked()).toContain(`PATCH /v1/templates/${RESEARCH}`);
  });
  expect(await sent()).toContainEqual(expect.objectContaining({ asked: {} }));
});

test("an opened template names what it asks for, and what it falls back to", async () => {
  serving([
    aTemplate({
      arguments: { directory: "inbox" },
      asked: { directory: { label: "project" } },
    }),
  ]);

  render(Templates);

  expect(await screen.findByText(/asks each time/)).toBeTruthy();
  await open(/research/);
  expect(await said("project")).toBe("asked each time default inbox");
});

const APPENDING = {
  ...CREATE_OR_APPEND,
  argumentsSchema: {
    ...CREATE_OR_APPEND.argumentsSchema,
    properties: {
      ...CREATE_OR_APPEND.argumentsSchema.properties,
      at: {
        type: "string",
        title: "at",
        enum: ["first", "last"],
        default: "last",
      },
    },
  },
};

const openedWith = async (overrides: Record<string, unknown>) => {
  serving(
    [aTemplate({ capability: "create-or-append", ...overrides })],
    { kind: "fits" },
    [aDestination()],
    [APPENDING],
  );
  render(Templates);
  await open(/research/);
};

test("an opened template that may append says first or last under its place", async () => {
  await openedWith({ arguments: { path: "todo.md", at: "first" } });

  await vi.waitFor(async () => expect(await said("at")).toBe("first"));
  expect(await said("place")).toBe("todo.md");
});

test("an opened template that only makes new notes says neither first nor last", async () => {
  await openedWith({ arguments: { path: "projects/", at: "first" } });

  await vi.waitFor(async () => expect(await said("place")).toBe("projects/"));
  expect(document.querySelector('[data-fact="at"]')).toBeNull();
});

test("an opened template asking first or last says so once, as it says the rest it asks", async () => {
  await openedWith({
    arguments: { path: "todo.md", at: "first" },
    asked: { at: {} },
  });

  await vi.waitFor(async () =>
    expect(await said("at")).toBe("asked each time default first"),
  );
  expect(document.querySelectorAll('[data-fact="at"]')).toHaveLength(1);
});

test("an open template's ways are commands about it, and Delete asks", async () => {
  serving([aTemplate()]);
  render(Templates);

  await taking("new-template");
  expect(address.path).toBe("/settings/templates?new");
  address.path = "/settings/templates";
  await open(/research/);

  const report = `GET /v1/templates/${RESEARCH}/report`;
  await vi.waitFor(() => expect(asked()).toContain(report));
  const before = asked().filter((route) => route === report).length;
  const check = await taking("check");
  expect(check.on).toEqual({
    kind: "template",
    id: RESEARCH,
    name: "research",
  });
  await vi.waitFor(() =>
    expect(asked().filter((route) => route === report).length).toBeGreaterThan(
      before,
    ),
  );

  await taking("delete");
  expect(
    await screen.findByText(/Records made from it keep resolving/),
  ).toBeDefined();
  expect(asked()).not.toContain(`DELETE /v1/templates/${RESEARCH}`);
});

test("what an open template publishes can be read as its page goes", async () => {
  serving([aTemplate()]);
  render(Reading);
  render(Templates);
  await open(/research/);
  await vi.waitFor(() => expect(live()).toContain("delete"));

  address.path = "/settings/templates";
  expect(() => live()).not.toThrow();
  await vi.waitFor(() => expect(live()).toContain("new-template"));
});
