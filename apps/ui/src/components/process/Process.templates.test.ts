import { fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { asked as sentTo, json, routeOf } from "@notemap/client/testing";
import { online } from "$testing/dom";
import { asked, client, pool, sent } from "$testing/pool";
import { notices } from "$lib/status/notices.svelte";
import {
  left,
  addingTag,
  WHEN,
  VAULT,
  BOARD,
  describes,
  CREATE,
  CREATE_WITH_SWITCHES,
  CREATE_WITH_DEFAULT,
  APPEND,
  CREATE_OR_APPEND,
  TEXT,
  capability,
  settled,
  aDestination,
  answered,
  serving,
  aCapture,
  draw,
  choose,
  described,
  held,
  commit,
  RESEARCH,
  RESOLVED,
  RESEARCHING,
  drawAbout,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/**
 * Whatever kind the template's destination is, taking it draws what it resolved
 * to as a summary rather than as a form: a template is a decision somebody
 * already made, and `edit` is the way to correct it.
 */
test("takes a template, draws what it resolved to, and leaves it editable", async () => {
  serving(RESEARCHING);

  draw();
  await choose("research");

  await screen.findByRole("button", { name: /for this route$/ });
  expect(screen.getByText("research/2026-09-04")).toBeDefined();
  expect(screen.queryByLabelText("directory")).toBeNull();
  expect(within(settled()).getByText("research")).toBeTruthy();

  await fireEvent.click(
    screen.getByRole("button", { name: /for this route$/ }),
  );

  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  expect(directory.value).toBe("research/2026-09-04");

  await fireEvent.input(directory, { target: { value: "reading/2026" } });
  expect(directory.value).toBe("reading/2026");
});

/**
 * The refusal lands on the template's row and on its destination's; the place
 * section has nothing left to ask about and must not stand there asking.
 */
test("a template whose destination cannot describe itself leaves nothing applied, and asks nothing", async () => {
  serving({
    templates: [RESEARCH],
    resolved: { ...RESOLVED, arguments: {} },
    description: {
      kind: "unusable",
      detail: "nothing here speaks the kanban kind",
    },
  });

  draw();
  await choose("research");

  expect(
    await screen.findAllByText(/nothing here speaks the kanban kind/),
  ).toHaveLength(2);
  await vi.waitFor(() =>
    expect(document.querySelector("[data-asking]")).toBeNull(),
  );
});

test("a destination that refuses is said on a template into it that nobody took", async () => {
  serving({
    ...RESEARCHING,
    description: {
      kind: "unusable",
      detail: "nothing here speaks the kanban kind",
    },
  });

  draw();
  await choose("Vault");

  await vi.waitFor(() =>
    expect(screen.getByRole("button", { name: "research" })).toHaveProperty(
      "title",
      "unusable — nothing here speaks the kanban kind",
    ),
  );
});

/** The capability choice is part of the form, so a taken template hides it too. */
test("a template's summary hides the capability choice until edit", async () => {
  serving({
    ...RESEARCHING,
    destinations: [aDestination({ kind: "arena" })],
    description: describes(CREATE, APPEND),
  });

  draw();
  await choose("research");

  await screen.findByRole("button", { name: /for this route$/ });
  expect(screen.queryByRole("radio", { name: "new note" })).toBeNull();

  await fireEvent.click(
    screen.getByRole("button", { name: /for this route$/ }),
  );

  expect(
    (await screen.findByRole("radio", { name: "new note" })).getAttribute(
      "aria-checked",
    ),
  ).toBe("true");
});

/**
 * The line settles `create-or-append` for a kind that draws it — but a template
 * has already settled one, and overwriting it made the commit read as a
 * decision of the person's own: the record would not name the template, and an
 * `establish` template would never learn its folder was there.
 */
test("keeps the capability a template resolved to, over the one the line settles", async () => {
  const transport = // Declares the line's capability too, which is what used to win.
    serving({
      ...RESEARCHING,
      description: describes(CREATE_OR_APPEND, CREATE),
    });

  draw();
  await choose("research");
  await fireEvent.click(
    await screen.findByRole("button", { name: /for this route$/ }),
  );

  // `create`'s form, not the line: the template said what it meant.
  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  expect(directory.value).toBe("research/2026-09-04");
  expect(screen.queryByRole("combobox", { name: "place" })).toBeNull();

  await commit();

  // Untouched, so it commits *as* the template — which is what makes the
  // record name it, and an `establish` template learn its folder is there.
  await vi.waitFor(async () => {
    const sentBody = await sentTo(transport)
      .find((each) => routeOf(each) === "POST /v1/items/one/route")
      ?.clone()
      .json();
    expect(sentBody).toEqual({ template: RESEARCH.id });
  });
});

test("commits an untouched template as the template, so the record names it", async () => {
  serving(RESEARCHING);

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({ template: RESEARCH.id });
});

/**
 * The destination's settings moved since the template was saved, so the form
 * no longer offers the field the template holds. Nothing was corrected.
 */
test("a template holding a field the form does not offer is still untouched", async () => {
  serving({
    templates: [RESEARCH],
    resolved: {
      ...RESOLVED,
      arguments: { ...RESOLVED.arguments, triggerTags: true },
    },
    description: describes(CREATE_WITH_SWITCHES),
  });

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({ template: RESEARCH.id });
});

test("commits a corrected one as the decision it became", async () => {
  serving(RESEARCHING);

  draw();
  await choose("research");
  await fireEvent.click(
    await screen.findByRole("button", { name: /for this route$/ }),
  );
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "reading/2026" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "reading/2026" },
  });
});

/**
 * However a template was reached, the item ends up carrying its tag: the
 * classification is the same, and the record the route just made is what stops
 * the tag filing a second copy.
 */
test("puts a template's trigger tag on the item it routed", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, RESOLVED);
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        at: WHEN,
        state: "delivered",
        target: {},
        applied: { template: RESEARCH.id, firedByTag: false },
      });
    }
    if (route === "POST /v1/items/one/tag") return json(200, aCapture());
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });
  await commit();

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain("POST /v1/items/one/tag");
  });
  expect(await sent()).toContainEqual({ tag: RESEARCH.triggerTag });
  expect(notices.shown.at(-1)?.offer).toBeUndefined();
});

/**
 * The tag goes after the route, so an undo pressed while it is still on its way
 * would reach the pool first, and the tag would then find nothing to absorb it
 * and file the item again.
 */
test("undoing a template's route lets its trigger tag land before calling the route off", async () => {
  let release = () => {};
  const held = new Promise<void>((done) => {
    release = done;
  });
  const reached: string[] = [];
  const record = {
    id: "r",
    item: "one",
    at: WHEN,
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: {
      kind: "destination",
      destination: VAULT,
      capability: "create",
      arguments: { directory: "research/2026-09-04" },
    },
    applied: { template: RESEARCH.id, firedByTag: false },
  };

  pool(async (request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, RESOLVED);
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE));
    }
    if (route === "POST /v1/items/one/route") return json(200, record);
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [record] });
    }
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "POST /v1/items/one/tag") {
      await held;
      reached.push("tag");
      return json(200, aCapture());
    }
    if (route === "POST /v1/routing/r/cancel") {
      reached.push("cancel");
      return new Response(null, { status: 204 });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  // The surface draws the client's own copy, which a route then folds into.
  await client.item("one");

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });
  await commit();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await new Promise((done) => setTimeout(done, 20));
  expect(reached).toEqual([]);

  release();
  await vi.waitFor(() => expect(reached).toEqual(["tag", "cancel"]));
});

/** Corrected, the decision is the person's own, and their tags are their own too. */
test("leaves a corrected template's tag off the item", async () => {
  const transport = serving(RESEARCHING);

  draw();
  await choose("research");
  await fireEvent.click(
    await screen.findByRole("button", { name: /for this route$/ }),
  );
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "reading/2026" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/route",
    );
  });
  expect(sentTo(transport).map(routeOf)).not.toContain(
    "POST /v1/items/one/tag",
  );
});

const LINED_RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a81",
  name: "research",
  destination: VAULT,
  capability: "create-or-append",
  arguments: { path: "research/{{captured_at}}.md" },
  triggerTag: "route/research",
};

/** A template whose destination draws the typed line, for the read-only place. */
const LINED_TEMPLATE = {
  templates: [LINED_RESEARCH],
  resolved: {
    destination: VAULT,
    capability: "create-or-append",
    arguments: { path: "research/2026-09-04.md" },
  },
  description: describes(CREATE_OR_APPEND),
  candidates: () => answered([]),
};

/**
 * A template whose destination draws the typed line: taking it resolves the
 * place, and the line stays behind `edit` rather than open for typing — a
 * template is a decision somebody already made.
 */
test("a lined template draws its place read-only, with edit to reopen the line", async () => {
  serving(LINED_TEMPLATE);

  draw();
  await choose("research");

  // The read-only summary, not the line: its own `edit` is what says so.
  await screen.findByRole("button", { name: /for this route$/ });
  expect(screen.getByText("research/2026-09-04.md")).toBeDefined();
  expect(screen.queryByRole("combobox", { name: "place" })).toBeNull();

  await fireEvent.click(
    screen.getByRole("button", { name: /for this route$/ }),
  );

  const line = (await screen.findByRole("combobox", {
    name: "place",
  })) as HTMLInputElement;
  expect(line.value).toBe("research/2026-09-04.md");
});

/** Opening the line and touching nothing is not a correction. */
test("a lined template edited and left alone still commits as the template", async () => {
  serving(LINED_TEMPLATE);

  draw();
  await choose("research");
  await fireEvent.click(
    await screen.findByRole("button", { name: /for this route$/ }),
  );
  await screen.findByRole("combobox", { name: "place" });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({ template: LINED_RESEARCH.id });
});

/** Taking a destination directly still draws the line at once: only a template starts read-only. */
test("choosing a destination directly draws the line, not the read-only summary", async () => {
  serving(LINED_TEMPLATE);

  draw();
  await choose(/Vault/);

  expect(await screen.findByRole("combobox", { name: "place" })).toBeDefined();
  expect(screen.queryByRole("button", { name: /for this route$/ })).toBeNull();
});

/** `change`, behind the template's own line, gives the decision back, including the place. */
test("changing the destination after a lined template gives the line back", async () => {
  serving(LINED_TEMPLATE);

  draw();
  await choose("research");
  await screen.findByText("research/2026-09-04.md");

  await fireEvent.click(screen.getByRole("button", { name: "change" }));
  await choose(/Vault/);

  expect(await screen.findByRole("combobox", { name: "place" })).toBeDefined();
});

/**
 * Routing by a tag beside the decision would make it twice, so a trigger tag
 * typed here takes its template into the decision instead, and nothing goes
 * until that is committed.
 */
test("takes the template of a trigger tag typed in its own row, and routes nothing", async () => {
  serving(RESEARCHING);

  draw();
  await screen.findByText("tags");

  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "route/research" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  await screen.findByRole("button", { name: /for this route$/ });
  expect(screen.getByText("research/2026-09-04")).toBeDefined();
  expect(asked()).not.toContain("POST /v1/items/one/tag");
  expect(asked()).not.toContain("POST /v1/items/one/route");
  expect(left()).toBeUndefined();
});

/**
 * The row draws the client's held copy rather than the item the composer
 * opened on, so a tag taken here is drawn taken at once — and taken off again
 * by pressing it.
 */
test("draws a tag taken in its own row as taken, at once", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "POST /v1/items/one/tag") return json(200, aCapture());
    return json(200, { values: [] });
  });
  await client.item("one");

  draw();
  await screen.findByText("tags");

  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "seedling" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  await screen.findByRole("button", { name: "remove seedling" });
  await fireEvent.click(
    screen.getByRole("button", { name: "remove seedling" }),
  );
  await vi.waitFor(() => {
    expect(screen.queryByRole("button", { name: "seedling" })).toBeNull();
  });
});

test("draws a stranded template with its reason rather than removing it", async () => {
  serving({
    templates: [{ ...RESEARCH, destination: BOARD }],
    resolved: RESOLVED,
  });

  draw();

  const option = await screen.findByRole("button", { name: /research/ });
  expect(option.textContent).toContain("its destination was deleted");
});

/**
 * Two decisions, made together and drained apart. The person classified the
 * item and that was true; the route failing is not a reason to un-say it.
 */
test("a tag taken in the composer stays applied when the route fails", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route === "GET /v1/tags") {
      return json(200, {
        values: [{ name: "seedling", items: 3, unprocessed: 3 }],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_OR_APPEND));
    }
    if (route.endsWith("/candidates")) return json(200, answered([]));
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "POST /v1/items/one/tag") {
      return json(
        200,
        aCapture({ tags: [{ name: "seedling", addedAt: WHEN }] }),
      );
    }
    if (route === "POST /v1/items/one/route") {
      return json(503, { error: { code: "unreachable" } });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.tags.load();
  // The row draws the client's held copy, so the item is held before it opens.
  await client.item("one");

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  await addingTag();
  await fireEvent.mouseDown(
    await screen.findByRole("option", { name: "seedling" }),
  );
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });

  await commit();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });

  expect(left()).toBeUndefined();
  expect(screen.getByRole("button", { name: "remove seedling" })).toBeDefined();
});

test("the surface's tags are offered whatever the pool is doing", async () => {
  serving();
  online(false);
  draw();

  await addingTag();
});

/** `where` offers the templates; a trigger tag here would be a second way to take one. */
test("offers no trigger tag that has never filed anything yet", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "GET /v1/tags") {
      return json(200, {
        values: [{ name: "seedling", items: 3, unprocessed: 3 }],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_OR_APPEND));
    }
    if (route.endsWith("/candidates")) return json(200, answered([]));
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.tags.load();
  await client.templates.load();

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  await addingTag();
  await screen.findByRole("option", { name: "seedling" });
  expect(screen.queryByRole("option", { name: /route\/research/ })).toBeNull();
});

test("offers no trigger tag the pool has seen in use", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "GET /v1/tags") {
      return json(200, {
        values: [
          { name: "route/research", items: 2, unprocessed: 0 },
          { name: "seedling", items: 3, unprocessed: 3 },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(CREATE_OR_APPEND));
    }
    if (route.endsWith("/candidates")) return json(200, answered([]));
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.tags.load();
  await client.templates.load();

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  await addingTag();
  await screen.findByRole("option", { name: "seedling" });
  expect(screen.queryByRole("option", { name: /route\/research/ })).toBeNull();
});

/**
 * A trigger tag that filed the item still stands until the routing is
 * cancelled, so the chooser draws it inert rather than a control that would
 * refuse the press.
 */
test("draws a trigger tag that filed the item as inert, not a control", async () => {
  const held = aCapture({
    tags: [{ name: "route/research", addedAt: WHEN }],
    routing: {
      records: 1,
      pending: 0,
      to: [{ kind: "destination", destination: VAULT }],
      templates: [RESEARCH.id],
    },
  });
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, held);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.templates.load();
  await client.item("one");

  draw(held);
  await screen.findByText("tags");

  // The template band also says "research", inside its own button: the
  // carried tag's span is the one that is not inside a control at all.
  const tag = screen
    .getAllByText("research")
    .find((each) => each.tagName === "SPAN" && each.closest("button") === null);
  expect(tag).toBeDefined();
  expect(tag?.closest("[title]")?.getAttribute("title")).toBe(
    "filed the item — cancel the routing to take it off",
  );
  expect(
    screen.queryByRole("button", {
      name: "route/research, routes to research",
    }),
  ).toBeNull();
});

/**
 * A template's arguments *are* the decision it saved. A default written into a
 * field it left empty would commit as a correction of it, and the record would
 * stop naming the template.
 */
test("leaves a template's own arguments alone", async () => {
  const transport = serving({
    ...RESEARCHING,
    description: describes(CREATE_WITH_DEFAULT),
  });

  draw();
  await choose("research");
  await fireEvent.click(
    await screen.findByRole("button", { name: /for this route$/ }),
  );

  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  expect(directory.value).toBe("research/2026-09-04");

  await commit();

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/route",
    );
  });
  expect(await sent()).toContainEqual({ template: RESEARCH.id });
});

test("draws the item's tags in the composer alone, not in the head", async () => {
  serving();
  const tagged = aCapture({ tags: [{ name: "seedling", addedAt: WHEN }] });

  draw(tagged);
  await screen.findByText("tags");

  expect(screen.getAllByText("seedling")).toHaveLength(1);
});

test("the tags section is open with no tags, its + drawn", async () => {
  serving();

  draw();

  await screen.findByText("tags");
  expect(screen.getByRole("button", { name: "Add a tag" })).toBeDefined();
});

test("a template whose destination is disabled says so", async () => {
  serving({
    destinations: [aDestination({ retired: true })],
    templates: [RESEARCH],
  });

  draw();

  const option = await screen.findByRole("button", { name: /research/ });
  expect(option.textContent).toContain("its destination is disabled");
});

const ASKING = {
  ...RESEARCH,
  asked: { filename: { label: "name" } },
};

test("a template that asks draws the field open, gives it the caret, and commits as the template", async () => {
  serving({ templates: [ASKING], resolved: RESOLVED });

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });

  const name = (await screen.findByLabelText("name")) as HTMLInputElement;
  await vi.waitFor(() => {
    expect(document.activeElement).toBe(name);
  });
  expect(held(screen.getByRole("button", { name: "Route" }))).toBe(true);

  await fireEvent.input(name, { target: { value: "milk.md" } });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    template: RESEARCH.id,
    arguments: { filename: "milk.md" },
  });
});

test("mod-enter on the emptied tag line routes, and with a tag typed takes the tag", async () => {
  serving({ templates: [RESEARCH], resolved: RESOLVED });
  draw();
  await choose("research");
  await vi.waitFor(() => {
    expect(held(screen.getByRole("button", { name: "Route" }))).toBe(false);
  });

  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "idea" } });
  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });
  expect(asked()).not.toContain("POST /v1/items/one/route");

  await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
});

test("a trigger tag typed in whose template asks takes the template, asking here", async () => {
  serving({ templates: [ASKING], resolved: RESOLVED });

  draw();
  await choose(/Vault/);
  await described();

  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "route/research" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  expect(await screen.findByLabelText("name")).toBeDefined();
  expect(left()).toBeUndefined();
  expect(asked()).not.toContain("POST /v1/items/one/tag");
});

test("a place a template fixed is changed for one route, which then goes as a decision of its own", async () => {
  serving(RESEARCHING);
  draw();

  await choose("research");
  const fixed = await screen.findByRole("button", { name: /for this route$/ });
  expect(fixed.textContent).toContain("set by research");

  await fireEvent.click(fixed);
  const directory = (await screen.findByLabelText(
    "directory",
  )) as HTMLInputElement;
  await fireEvent.input(directory, { target: { value: "elsewhere" } });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual(
    expect.objectContaining({
      destination: VAULT,
      arguments: { directory: "elsewhere" },
    }),
  );
});

/** A pool that holds back what a route of this kind answers until the test lets it go. */
function holdingBack(
  slow: (route: string) => boolean,
  { failing = false }: { failing?: boolean } = {},
) {
  const waiting: (() => void)[] = [];
  pool(async (request) => {
    const route = routeOf(request);
    if (slow(route)) {
      await new Promise<void>((done) => waiting.push(done));
      if (failing) return json(503, { error: { code: "unavailable" } });
    }
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [
          aDestination(),
          aDestination({ id: BOARD, name: "Board", kind: "arena" }),
        ],
      });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, RESOLVED);
    }
    if (route === `GET /v1/destinations/${BOARD}/description`) {
      return json(200, describes(capability("create", { channel: TEXT })));
    }
    if (route.endsWith("/description")) return json(200, describes(CREATE));
    return json(404, { error: { code: "unknown-route" } });
  });
  return {
    reached: () => waiting.length > 0,
    letGo: async () => {
      for (const done of waiting.splice(0)) done();
      await new Promise((later) => setTimeout(later, 20));
    },
  };
}

test("a template's resolve that lands after another destination was picked leaves it picked", async () => {
  const resolve = holdingBack(
    (route) => route === "GET /v1/items/one/route/resolve",
  );
  draw();

  await choose("research");
  await vi.waitFor(() => {
    expect(resolve.reached()).toBe(true);
  });
  await fireEvent.click(screen.getByRole("button", { name: "change" }));
  await choose(/Board/);
  await screen.findByLabelText("channel");

  await resolve.letGo();

  expect(settled().textContent).toContain("Board");
  expect(settled().textContent).not.toContain("research");
  expect(asked()).not.toContain(`GET /v1/destinations/${VAULT}/description`);
});

test("a description that lands after another destination was picked is not drawn as it", async () => {
  const vault = holdingBack(
    (route) => route === `GET /v1/destinations/${VAULT}/description`,
  );
  draw();

  await choose(/Vault/);
  await vi.waitFor(() => {
    expect(vault.reached()).toBe(true);
  });
  await fireEvent.click(screen.getByRole("button", { name: "change" }));
  await choose(/Board/);
  await fireEvent.input(await screen.findByLabelText("channel"), {
    target: { value: "boarded" },
  });

  await vault.letGo();

  expect(settled().textContent).toContain("Board");
  expect((screen.getByLabelText("channel") as HTMLInputElement).value).toBe(
    "boarded",
  );
  expect(screen.queryByLabelText("directory")).toBeNull();
});

test("a destination that fails after another was picked leaves the other picked", async () => {
  const vault = holdingBack(
    (route) => route === `GET /v1/destinations/${VAULT}/description`,
    { failing: true },
  );
  draw();

  await choose(/Vault/);
  await vi.waitFor(() => {
    expect(vault.reached()).toBe(true);
  });
  await fireEvent.click(screen.getByRole("button", { name: "change" }));
  await choose(/Board/);
  await screen.findByLabelText("channel");

  await vault.letGo();

  expect(settled().textContent).toContain("Board");
  expect(screen.getByLabelText("channel")).toBeDefined();
});
