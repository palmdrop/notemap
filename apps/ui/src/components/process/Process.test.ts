import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { tick } from "svelte";
import type { BeforeNavigate } from "@sveltejs/kit";

import {
  anItem,
  asked as sentTo,
  json,
  routeOf,
} from "@notemap/client/testing";

import { keyboard, online, viewport } from "$testing/dom";
import { asked, client, pool, sent } from "$testing/pool";
import { cancelRouting } from "$lib/routing/firing";
import { firings } from "$lib/routing/firings.svelte";
import { notices } from "$lib/status/notices.svelte";
import { NO_PREVIEW_OFFERED } from "$lib/status/said";
import { heading } from "$lib/frame/heading.svelte";
import { held as guarded } from "$lib/frame/leaving.svelte";
import { goto } from "$app/navigation";
import { resolve } from "$app/paths";
import Process from "./Process.svelte";

keyboard();

/**
 * Leaving the surface needs a router, and there is none outside the app. Every
 * navigation passes the guard the layout installs, as it does in the app.
 */
const went = vi.hoisted(() => ({
  to: [] as string[],
  /** What each navigation in `to` carried: history state, and whether it replaced. */
  with: [] as unknown[],
  guard: undefined as ((navigation: BeforeNavigate) => unknown) | undefined,
}));
vi.mock("$app/navigation", () => ({
  goto: (url: string | URL, options?: unknown) => {
    const at = new URL(String(url), "http://localhost");
    let cancelled = false;
    went.guard?.(navigation("goto", at, () => (cancelled = true)));
    if (!cancelled) {
      went.to.push(
        typeof url === "string" ? url : `${at.pathname}${at.search}`,
      );
      went.with.push(options);
    }
    return Promise.resolve();
  },
}));

function navigation(
  type: "goto" | "popstate" | "link",
  to: URL,
  cancel: () => void,
): BeforeNavigate {
  return {
    type,
    from: null,
    to: { url: to, params: null, route: { id: null } },
    willUnload: false,
    ...(type === "popstate" ? { delta: -1 } : {}),
    cancel,
    complete: Promise.resolve(),
  } as BeforeNavigate;
}

/** The system's back, as the browser sends it: past the guard, or held by it. */
function goneBack(): boolean {
  let cancelled = false;
  went.guard?.(
    navigation(
      "popstate",
      new URL("http://localhost/"),
      () => (cancelled = true),
    ),
  );
  return !cancelled;
}
vi.mock("$app/paths", () => ({
  resolve: (path: string, params?: Record<string, string>) =>
    params === undefined
      ? path
      : Object.entries(params).reduce(
          (made, [key, value]) => made.replace(`[${key}]`, value),
          path,
        ),
}));
vi.mock("$app/state", () => ({
  page: {
    url: new URL("http://localhost/items/one/process"),
    route: { id: "/items/[id]/process" },
  },
}));

beforeEach(() => {
  went.guard = guarded;
});

afterEach(() => {
  went.with = [];
  notices.clear();
  online(true);
  went.to = [];
});

/** Where the surface went when it was done: the queue, or the next item. */
const left = () => went.to.at(-1);

/** The tag section is always open, so the `+` is there to press. */
async function addingTag() {
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  return screen.getByRole("combobox", { name: "Add a tag" });
}

const WHEN = "2026-09-04T10:00:00.000Z";

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";
const BOARD = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a78";

const CREATE = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string" },
      filename: { type: "string" },
    },
  },
};

const CREATE_ASKABLE = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string", "x-notemap-candidates": true },
      filename: { type: "string" },
    },
  },
};

/** A field that may name only what the destination has, as an are.na channel is. */
const CREATE_OFFERED_ONLY = {
  ...CREATE_ASKABLE,
  argumentsSchema: {
    ...CREATE_ASKABLE.argumentsSchema,
    properties: {
      ...CREATE_ASKABLE.argumentsSchema.properties,
      directory: {
        type: "string",
        "x-notemap-candidates": true,
        "x-notemap-offered-only": true,
      },
    },
  },
};

const CREATE_ASKABLE_PATH = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: {
        type: "string",
        "x-notemap-candidates": true,
        "x-notemap-path": "folders",
      },
      filename: { type: "string", "x-notemap-path": "leaf" },
    },
  },
};

const CREATE_WITH_ENUM = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string" },
      frontmatter: { type: "string", enum: ["full", "none"] },
    },
  },
};

/** The markdown kinds' switches, as they declare them: two that inherit, one offered only while tags go. */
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

const CREATE_WITH_DEFAULT = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["directory"],
    properties: {
      directory: { type: "string", default: "inbox" },
      filename: { type: "string" },
    },
  },
};

const APPEND = { name: "append", accepts: ["text"] };

/** As the adapter declares it, titles and sentences and all. */
const CREATE_OR_APPEND = {
  name: "create-or-append",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        title: "place",
        description:
          "The note, relative to the vault's root. Ending in `/` names a folder, and the filename is derived.",
        "x-notemap-candidates": true,
        "x-notemap-path": true,
      },
      heading: {
        type: "string",
        title: "under",
        description: "The heading to append under.",
      },
    },
  },
};

/** What the route settled on, drawn where the destination line was. */
function settled(): HTMLElement {
  return screen.getByRole("group", { name: "chosen" });
}

function aDestination(overrides: Record<string, unknown> = {}) {
  return {
    id: VAULT,
    name: "Vault",
    kind: "filesystem",
    settings: {},
    retired: false,
    ...overrides,
  };
}

function serving(
  held: readonly Record<string, unknown>[],
  description: Record<string, unknown> = {
    kind: "described",
    capabilities: [CREATE],
  },
  preview: Record<string, unknown> = {
    kind: "previewed",
    content: {
      mediaType: "text/markdown",
      text: "# a thought\n",
      truncated: false,
    },
  },
  templates: readonly Record<string, unknown>[] = [],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") return json(200, { values: held });
    if (route === "GET /v1/templates") {
      return json(200, { values: templates });
    }
    if (route.endsWith("/description")) return json(200, description);
    if (route === "POST /v1/items/one/route/preview") {
      return json(200, preview);
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    if (route === "POST /v1/items/one/mark-processed") {
      return json(200, {
        id: "rec",
        item: "one",
        at: WHEN,
        state: "delivered",
        target: { kind: "user" },
      });
    }
    if (route === "POST /v1/items/one/archive") {
      return json(200, anItem("one", { archived: { archivedAt: WHEN } }));
    }
    if (route === "POST /v1/items/one/unarchive") {
      return json(200, anItem("one"));
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/**
 * A destination whose `create` capability's `directory` can be browsed. The
 * field is marked as no path, so this draws the schema-driven browser; a field
 * marked as one draws the typed line, exercised in `PathLine.test.ts`.
 */
function servingBrowsable(
  answerAt: (scope: string | undefined) => Record<string, unknown>,
  capability: Record<string, unknown> = CREATE_ASKABLE,
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "kanban" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [capability],
      });
    }
    if (route.endsWith("/candidates")) {
      const scope = new URL(request.url).searchParams.get("scope") ?? undefined;
      return json(200, answerAt(scope));
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** A capture with words in it, which is what a subject and a copy are read from. */
function aCapture(overrides: Record<string, unknown> = {}) {
  return anItem("one", {
    payload: {
      type: "text",
      content: { text: "a note" },
      metadata: {},
      assets: [],
    },
    ...overrides,
  });
}

function draw(item = aCapture()) {
  return render(Process, { props: { item } });
}

/** A button, or one part of a segmented choice. */
const choose = async (name: string | RegExp) =>
  fireEvent.click(
    await waitFor(
      () =>
        screen.queryByRole("radio", { name }) ??
        screen.getByRole("button", { name }),
    ),
  );

/**
 * A row in a browse, taken the way the typed line's tree is taken: `mousedown`
 * on the text, the rows being options rather than buttons so that `↑↓` can walk
 * them without moving focus off the line.
 */
const entry = async (text: string) =>
  fireEvent.mouseDown(await screen.findByText(text));

/** That the destination was taken and described: its one capability's fields are drawn. */
const described = async () => screen.findByLabelText("directory");

/**
 * `route`, once there is a decision to send. A kind declaring one capability
 * has it settled a tick after its description lands, so the commit is briefly
 * disabled where nothing is clicked in between.
 */
/**
 * Routing keeps the surface: the decision is cleared for a second place, and
 * `next →` is what moves on.
 */
const stayed = async () => {
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(left()).toBeUndefined();
  expect(
    await screen.findByRole("button", { name: "Route it somewhere else too" }),
  ).toBeDefined();
};

/** A main action that cannot be taken yet stays in its place, dashed, rather than disabled. */
const held = (button: HTMLElement) =>
  (button as HTMLButtonElement).disabled ||
  button.getAttribute("aria-disabled") === "true";

const commit = async () => {
  const button = (await screen.findByRole("button", {
    name: "Route",
  })) as HTMLButtonElement;
  await vi.waitFor(() => {
    expect(held(button)).toBe(false);
  });
  return fireEvent.click(button);
};

const RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a80",
  name: "research",
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research/{{captured_at}}" },
  folder: "create",
  triggerTag: "route/research",
};

/** Answers the resolve every taken template asks for, and the route it commits with. */
function servingTemplates(
  templates: readonly Record<string, unknown>[] = [RESEARCH],
  resolved: Record<string, unknown> = {
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research/2026-09-04" },
  },
  capabilities: readonly Record<string, unknown>[] = [CREATE],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: templates });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, resolved);
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/**
 * Whatever kind the template's destination is, taking it draws what it resolved
 * to as a summary rather than as a form: a template is a decision somebody
 * already made, and `edit` is the way to correct it.
 */
test("takes a template, draws what it resolved to, and leaves it editable", async () => {
  servingTemplates();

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
 * The refusal lands on the destination's own line; the place section has
 * nothing left to ask about and must not stand there asking.
 */
test("a template whose destination cannot describe itself leaves nothing applied, and asks nothing", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: {},
      });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "unusable",
        detail: "nothing here speaks the kanban kind",
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose("research");

  await screen.findByText(/nothing here speaks the kanban kind/);
  await vi.waitFor(() =>
    expect(document.querySelector("[data-asking]")).toBeNull(),
  );
});

/** The capability choice is part of the form, so a taken template hides it too. */
test("a template's summary hides the capability choice until edit", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "arena" })] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [CREATE, APPEND],
      });
    }
    return json(404, { error: { code: "unknown-route" } });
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
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      // Declares the line's capability too, which is what used to win.
      return json(200, {
        kind: "described",
        capabilities: [CREATE_OR_APPEND, CREATE],
      });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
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
  servingTemplates();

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
  servingTemplates(
    [RESEARCH],
    {
      destination: VAULT,
      capability: "create",
      arguments: { directory: "research/2026-09-04", triggerTags: true },
    },
    [CREATE_WITH_SWITCHES],
  );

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
  servingTemplates();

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
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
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
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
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
  const transport = servingTemplates();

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
function servingLinedTemplate(
  templates: readonly Record<string, unknown>[] = [LINED_RESEARCH],
  resolved: Record<string, unknown> = {
    destination: VAULT,
    capability: "create-or-append",
    arguments: { path: "research/2026-09-04.md" },
  },
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route === "GET /v1/templates") return json(200, { values: templates });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, resolved);
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
    }
    if (route.endsWith("/candidates")) return json(200, answered([]));
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/**
 * A template whose destination draws the typed line: taking it resolves the
 * place, and the line stays behind `edit` rather than open for typing — a
 * template is a decision somebody already made.
 */
test("a lined template draws its place read-only, with edit to reopen the line", async () => {
  servingLinedTemplate();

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
  servingLinedTemplate();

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
  servingLinedTemplate();

  draw();
  await choose(/Vault/);

  expect(await screen.findByRole("combobox", { name: "place" })).toBeDefined();
  expect(screen.queryByRole("button", { name: /for this route$/ })).toBeNull();
});

/** `change`, behind the template's own line, gives the decision back, including the place. */
test("changing the destination after a lined template gives the line back", async () => {
  servingLinedTemplate();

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
  servingTemplates();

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
  servingTemplates([{ ...RESEARCH, destination: BOARD }]);

  draw();

  const option = await screen.findByRole("button", { name: /research/ });
  expect(option.textContent).toContain("its destination was deleted");
});

/** The list is pool state; what one can do is I/O, and only the chosen one pays for it. */
test("describes the destination that was chosen and no other", async () => {
  serving([aDestination(), aDestination({ id: BOARD, name: "Board" })]);

  draw();
  await screen.findByRole("button", { name: /Vault/ });
  expect(asked().filter((each) => each.endsWith("/description"))).toEqual([]);

  await choose(/Vault/);
  await screen.findByLabelText("directory");

  expect(asked().filter((each) => each.endsWith("/description"))).toEqual([
    `GET /v1/destinations/${VAULT}/description`,
  ]);
});

test("composes a decision one step at a time and sends it", async () => {
  serving([aDestination()]);

  draw();
  await choose(/Vault/);

  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await stayed();
});

/** One capability that asks for nothing: taking the destination is the whole decision. */
test("a capability that asks for nothing is one choice away from routed", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });

  draw();
  await choose(/Vault/);

  const commit = screen.getByRole("button", { name: "Route" });
  await vi.waitFor(() => {
    expect(held(commit)).toBe(false);
  });

  await fireEvent.click(commit);
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
});

test("an unavailable destination stays in the list, says why, and is not routable", async () => {
  serving([aDestination()], {
    kind: "unusable",
    detail: "nothing here speaks the kanban kind",
  });

  draw();
  await choose(/Vault/);

  await screen.findByText(/nothing here speaks the kanban kind/);
  expect(
    (screen.getByRole("button", { name: /Vault/ }) as HTMLButtonElement)
      .disabled,
  ).toBe(true);
  expect(held(screen.getByRole("button", { name: "Route" }))).toBe(true);
});

test("a disabled destination is not offered at all", async () => {
  serving([
    aDestination({ retired: true }),
    aDestination({ id: BOARD, name: "Board" }),
  ]);

  draw();

  expect(
    (
      (await screen.findByRole("button", {
        name: /Board/,
      })) as HTMLButtonElement
    ).disabled,
  ).toBe(false);
  expect(screen.queryByRole("button", { name: /Vault/ })).toBeNull();
});

test("draws the capture in the head", async () => {
  serving([aDestination()]);

  draw();

  expect(await screen.findByText("a note")).toBeDefined();
});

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

const answered = (entries: readonly Record<string, unknown>[]) => ({
  kind: "answered",
  entries,
  truncated: false,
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
      return json(200, {
        kind: "described",
        capabilities: [CREATE_ASKABLE],
      });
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

/** A filesystem vault holding one note, so the line has something to forecast against. */
function servingVault(entries: readonly Record<string, unknown>[]) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [CREATE_OR_APPEND],
      });
    }
    if (route.endsWith("/candidates")) {
      const scope = new URL(request.url).searchParams.get("scope");
      return json(200, scope === null ? answered(entries) : answered([]));
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** A destination whose route answers whatever the delivery did. */
function routing(
  record: Record<string, unknown>,
  queued: readonly Record<string, unknown>[] = [],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [APPEND] });
    }
    if (route === "POST /v1/items/one/route") return json(200, record);
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: [record] });
    }
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === `POST /v1/routing/${String(record["id"])}/cancel`) {
      return new Response(null, { status: 204 });
    }
    if (route === "POST /v1/items/one/mark-processed") {
      return json(200, {
        id: "rec",
        item: "one",
        at: WHEN,
        state: "delivered",
        target: { kind: "user" },
      });
    }
    if (route === "GET /v1/queue") return json(200, { values: queued });
    return json(404, { error: { code: "unknown-route" } });
  });
}

function drawAbout(content: Record<string, unknown>) {
  render(Process, {
    props: {
      item: aCapture({
        payload: { type: "text", content, metadata: {}, assets: [] },
      }),
    },
  });
}

const routed = async (transport: ReturnType<typeof pool>) => {
  const sent = sentTo(transport).find(
    (request) => routeOf(request) === "POST /v1/items/one/route",
  );
  return (await sent?.clone().json()) as {
    capability: string;
    arguments: Record<string, unknown>;
  };
};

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

/** Written into the line rather than sent: committing stays `⌘/ctrl+⏎`'s. */
test("mod-shift-enter writes the free name beside a taken one, and mod-enter routes it", async () => {
  const transport = servingVault([
    { label: "decisions.md", value: "notes/decisions.md" },
  ]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = (await screen.findByRole("combobox")) as HTMLInputElement;
  await fireEvent.input(line, { target: { value: "decisions.md" } });
  await screen.findByText("append here");
  await fireEvent.keyDown(line, {
    key: "Enter",
    shiftKey: true,
    metaKey: true,
  });

  expect(line.value).toBe("decisions-1.md");
  await fireEvent.keyDown(line, { key: "Enter", metaKey: true });

  await vi.waitFor(async () => {
    expect(await routed(transport)).toMatchObject({
      capability: "create-or-append",
      arguments: { path: "decisions-1.md" },
    });
  });
});

/** Typed from memory before this: the values are the field, so they are offered. */
test("chooses an argument the schema fixes rather than typing it", async () => {
  const transport = await pickingFrontmatter(["full"]);

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({
      directory: "inbox",
      frontmatter: "full",
    });
  });
});

/** Absent is a value here — it inherits — so there has to be a way back to it. */
test("an argument taken again stays taken, the default being drawn as picked", async () => {
  const transport = await pickingFrontmatter(["full", "full"]);

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({
      directory: "inbox",
      frontmatter: "full",
    });
  });
});

/** A switch about the tags means nothing while no tags go, so it is not offered. */
test("offers a conditional argument only once the others make it mean something", async () => {
  const transport = serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_SWITCHES],
  });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  const how = () => within(section("how"));
  expect(how().queryByText("trigger tags")).toBeNull();

  const [hashtagsYes] = how().getAllByRole("radio", { name: "yes" });
  await fireEvent.click(hashtagsYes as HTMLElement);
  expect(await how().findByText("trigger tags")).toBeDefined();

  const [, triggerYes] = how().getAllByRole("radio", { name: "yes" });
  await fireEvent.click(triggerYes as HTMLElement);
  const [hashtagsNo] = how().getAllByRole("radio", { name: "no" });
  await fireEvent.click(hashtagsNo as HTMLElement);
  expect(how().queryByText("trigger tags")).toBeNull();

  await commit();
  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({
      directory: "inbox",
      hashtags: false,
    });
  });
});

/** The destination's own setting is what an untouched argument comes out as, so it is what decides. */
test("judges a conditional argument against what the destination's settings imply", async () => {
  serving([aDestination({ settings: { frontmatter: "full" } })], {
    kind: "described",
    capabilities: [CREATE_WITH_SWITCHES],
  });

  draw();
  await choose(/Vault/);
  await screen.findByLabelText("directory");

  expect(await screen.findByText("trigger tags")).toBeDefined();
  // Left unset, the default is drawn as the one picked.
  const full = screen.getByRole("radio", { name: "full" });
  expect(full.getAttribute("aria-checked")).toBe("true");
});

async function pickingFrontmatter(taken: readonly string[]) {
  const transport = serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_ENUM],
  });

  draw();
  await choose(/Vault/);

  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  for (const one of taken) await choose(one);
  await commit();

  return transport;
}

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
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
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

const typing = () =>
  screen.getByRole("combobox", { name: "what became of it" });

test("takes a destination by typing enough of its name", async () => {
  serving([aDestination(), aDestination({ id: BOARD, name: "Board" })]);

  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.input(typing(), { target: { value: "vau" } });
  await fireEvent.keyDown(typing(), { key: "Enter" });

  await described();
  expect(asked()).toContain(`GET /v1/destinations/${VAULT}/description`);
});

/** Taking one of several would be a guess, and the line does not guess. */
test("an ambiguous prefix takes nothing", async () => {
  serving([
    aDestination({ name: "Vault one" }),
    aDestination({ id: BOARD, name: "Vault two" }),
  ]);

  draw();
  await screen.findByRole("button", { name: /Vault one/ });

  await fireEvent.input(typing(), { target: { value: "vault" } });
  await fireEvent.keyDown(typing(), { key: "Enter" });

  // Both still drawn, neither marked: nothing was narrowed to.
  expect(
    screen.getByRole("button", { name: "Vault one" }).hasAttribute("data-hit"),
  ).toBe(false);
  expect(screen.getByRole("button", { name: "Vault two" })).toBeDefined();
  expect(asked()).not.toContain(`GET /v1/destinations/${VAULT}/description`);
});

/** It never becomes a segment of anything, so a space in it needs no rule. */
test("completes a name with a space in it", async () => {
  serving([aDestination({ name: "obsidian vault" })]);

  draw();
  await screen.findByRole("button", { name: /obsidian vault/ });

  await fireEvent.input(typing(), { target: { value: "obsidian v" } });
  await fireEvent.keyDown(typing(), { key: "Tab" });

  await described();
});

test("the destination leaves the line and reads settled in its section", async () => {
  serving([aDestination()]);

  draw();
  await choose(/Vault/);
  await described();

  expect(within(settled()).getByText("Vault")).toBeDefined();
  expect(
    screen.queryByRole("combobox", { name: "what became of it" }),
  ).toBeNull();

  // The way back, since `esc` leaves the surface rather than the decision.
  await fireEvent.click(screen.getByRole("button", { name: "change" }));
  expect(
    screen.getByRole("combobox", { name: "what became of it" }),
  ).toBeDefined();
});

test("backspacing out of an empty line gives the destination back", async () => {
  servingVault([]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.keyDown(line, { key: "Backspace" });

  await vi.waitFor(() => {
    expect(
      screen.getByRole("combobox", { name: "what became of it" }),
    ).toBeDefined();
  });
  expect(screen.queryByRole("button", { name: "change" })).toBeNull();
});

/** Present and unavailable is not the same as unreachable, and it stays visible. */
test("an unusable destination is not takeable by typing either", async () => {
  serving([aDestination()], {
    kind: "unusable",
    detail: "nothing here speaks the kanban kind",
  });

  draw();
  await choose(/Vault/);
  await screen.findByText(/nothing here speaks the kanban kind/);

  await fireEvent.input(typing(), { target: { value: "vau" } });
  await fireEvent.keyDown(typing(), { key: "Enter" });

  expect(screen.queryByLabelText("directory")).toBeNull();
  expect(screen.getByRole("button", { name: /Vault/ })).toBeDefined();
});

test("the list still works, typing being an accelerator and not a replacement", async () => {
  serving([aDestination()]);

  draw();
  await choose(/Vault/);

  expect(await screen.findByLabelText("directory")).toBeDefined();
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
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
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

/** The line says what will happen, so choosing it is not a step anybody takes. */
test("the kind that draws the line settles what to do, with no do step", async () => {
  servingVault([]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  expect(await screen.findByRole("combobox", { name: "place" })).toBeDefined();
  expect(
    screen.queryByRole("radio", { name: "new note or append" }),
  ).toBeNull();
});

/** One thing it can do is not a choice, so it is not one anybody is asked to make. */
test("a kind that can do one thing settles it, with no do step", async () => {
  servingBrowsable(() => ({
    kind: "answered",
    entries: [{ label: "inbox", value: "inbox" }],
    truncated: false,
  }));

  draw();
  await choose(/Vault/);

  expect(await screen.findByLabelText("directory")).toBeDefined();
  expect(screen.queryByRole("radio", { name: "new note" })).toBeNull();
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

test("draws what the destination offers under the field", async () => {
  await browsingChannels();

  expect(await screen.findByText("Reading")).toBeDefined();
  expect(screen.getByText("Field Recordings")).toBeDefined();
});

test("narrows what is drawn to what is typed", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "read" } });

  expect(screen.getByText("Reading")).toBeDefined();
  expect(screen.getByText("Reading Notes")).toBeDefined();
  expect(screen.queryByText("Field Recordings")).toBeNull();
});

/** A title is what a person types; a slug is what the field is sent with. */
test("completes a title typed to the value the field holds", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Field" } });
  await fireEvent.keyDown(field, { key: "Tab" });

  expect(field.value).toBe("field-recordings");
  // Still matched, so the one it resolved to stays under the field.
  expect(screen.getByText("Field Recordings")).toBeDefined();
});

/** As far as the two slugs agree, in the spelling the field will be sent with. */
test("completes only as far as several agree", async () => {
  const field = await browsingChannels();
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Readi" } });
  await fireEvent.keyDown(field, { key: "Tab" });

  expect(field.value).toBe("reading");
});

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
      return json(200, { kind: "described", capabilities: [CREATE_ASKABLE] });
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

/** Unmarked, a field may hold what nothing lists, so the head of a title is a value of its own. */
test("routes the head of a title as typed where the field may hold something new", async () => {
  const transport = servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "Field" } });
  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({ directory: "Field" });
  });
});

test("resolves it on leaving the line too, so the pointer gets there as well", async () => {
  servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "field recordings" } });
  await fireEvent.blur(field);

  expect(field.value).toBe("field-recordings");
});

/** An answer is one page of what a destination holds, so not being in it is not being wrong. */
test("leaves something it does not recognise exactly as written, and still routes", async () => {
  const transport = servingBrowsable(() => answered(CHANNELS));
  draw();
  await choose(/Vault/);
  const field = (await screen.findByLabelText("directory")) as HTMLInputElement;
  await screen.findByText("Reading");

  await fireEvent.input(field, { target: { value: "12345" } });
  await fireEvent.keyDown(field, { key: "Enter", metaKey: true });

  await vi.waitFor(async () => {
    expect((await routed(transport)).arguments).toEqual({ directory: "12345" });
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

/** More than one and it is asked, its capabilities being its own to pick among. */
test("a kind that draws the browser chooses among two", async () => {
  serving([aDestination({ kind: "kanban" })], {
    kind: "described",
    capabilities: [CREATE, APPEND],
  });

  draw();
  await choose(/Vault/);

  expect(await screen.findByRole("radio", { name: "new note" })).toBeDefined();
  expect(screen.getByRole("radio", { name: "append" })).toBeDefined();
  // Nothing is picked for you, so no field is drawn until one is.
  expect(screen.queryByLabelText("directory")).toBeNull();

  await choose("new note");
  expect(await screen.findByLabelText("directory")).toBeDefined();
});

/** A composer you type into has to be one the caret is already in. */
test("the destination line has the caret when the composer opens", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });

  const line = await screen.findByRole("combobox", {
    name: "what became of it",
  });
  expect(document.activeElement).toBe(line);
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

test("the destination line takes it back when the place is released", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });

  await choose(/Vault/);
  const place = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.keyDown(place, { key: "Backspace" });

  const line = await screen.findByRole("combobox", {
    name: "what became of it",
  });
  expect(document.activeElement).toBe(line);
});

/** The whole list is drawn below it already; narrowing nothing is not a choice. */
test("does not say the destination list twice before one is typed", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });

  await screen.findByRole("button", { name: "Vault" });
  expect(screen.getAllByText("Vault")).toHaveLength(1);
});

test("narrows the bands to what is typed, and draws the one hit bold", async () => {
  servingVault([]);
  drawAbout({ text: "a note" });

  await screen.findByRole("button", { name: "Vault" });

  const line = screen.getByRole("combobox", { name: "what became of it" });
  await fireEvent.input(line, { target: { value: "Va" } });

  expect(screen.getAllByText("Vault")).toHaveLength(1);
  expect(
    screen.getByRole("button", { name: "Vault" }).hasAttribute("data-hit"),
  ).toBe(true);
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

const aTarget = {
  kind: "destination",
  destination: VAULT,
  capability: "append",
  arguments: {},
};

const UNTIL = "2026-09-03T10:00:05.000Z";

/** Taken back from where it was made, while nothing has been attempted. */
test("offers cancel under the head while the route just made is pending", async () => {
  routing({
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    // Still open whenever this runs.
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: aTarget,
  });
  // The surface draws the client's own copy, which a route then folds into.
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/u/cancel");
  });
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));
});

/** A pending record the shell routed, its window closing `after` milliseconds from now. */
function routedPending(after: number) {
  routing({
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + after).toISOString(),
    state: "pending",
    target: aTarget,
  });
}

/** A pending record the shell routed, by hand or by a template, which the pool cancels when asked. */
function routingToDrafts() {
  let cancelled = false;
  const record = {
    id: "u",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: {
      kind: "destination",
      destination: VAULT,
      capability: "create",
      arguments: { directory: "drafts" },
    },
  };
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: [RESEARCH] });
    }
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "POST /v1/items/one/route") return json(200, record);
    if (route === "GET /v1/items/one/routing") {
      return json(200, { values: cancelled ? [] : [record] });
    }
    if (route === "POST /v1/routing/u/cancel") {
      cancelled = true;
      return new Response(null, { status: 204 });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** What the check reads back, fact by fact. */
const checked = () =>
  [...document.querySelectorAll("[data-step=check] [data-fact]")].map((one) =>
    one.textContent.replace(/\s+/g, " ").trim(),
  );

/** Every route the page sent, as the pool was asked it. */
const routesSent = (transport: ReturnType<typeof pool>) =>
  Promise.all(
    sentTo(transport)
      .filter((request) => routeOf(request) === "POST /v1/items/one/route")
      .map(async (request) => (await request.clone().json()) as unknown),
  );

test("Cancel inside the window goes back to the check with every fact as it was, and Route sends again", async () => {
  viewport(390);
  const transport = routingToDrafts();
  await client.item("one");

  draw();
  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await fireEvent.input(await described(), { target: { value: "drafts" } });
  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  const before = checked();
  expect(before.join(" ")).toContain("drafts");

  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
  expect(asked()).toContain("POST /v1/routing/u/cancel");
  expect(screen.queryByText("and then")).toBeNull();
  expect(checked()).toEqual(before);

  await commit();
  await vi.waitFor(async () =>
    expect(await routesSent(transport)).toHaveLength(2),
  );
  const [first, second] = await routesSent(transport);
  expect(second).toEqual(first);
  viewport(1024);
});

test("Cancel back into the steps leaves the route begun again, so leaving asks", async () => {
  viewport(390);
  try {
    routingToDrafts();
    await client.item("one");
    draw();
    await choose("Vault");
    await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
    await fireEvent.input(await described(), { target: { value: "drafts" } });
    await fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await commit();
    await fireEvent.click(
      await screen.findByRole("button", { name: "Cancel" }),
    );
    await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
    went.to = [];

    await fireEvent.keyDown(window, { key: "Escape" });

    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(left()).toBeUndefined();
  } finally {
    viewport(1024);
  }
});

test("cancel beside the item's line, when wide, goes back into the steps as well", async () => {
  viewport(1024);
  const transport = routingToDrafts();
  await client.item("one");

  draw();
  await choose("Vault");
  await fireEvent.input(await described(), { target: { value: "drafts" } });
  const before = checked();

  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  await fireEvent.click(await screen.findByRole("button", { name: "cancel" }));
  await vi.waitFor(() => expect(screen.queryByText("and then")).toBeNull());
  expect(asked()).toContain("POST /v1/routing/u/cancel");
  expect(checked()).toEqual(before);

  await commit();
  await vi.waitFor(async () =>
    expect(await routesSent(transport)).toHaveLength(2),
  );
  const [first, second] = await routesSent(transport);
  expect(second).toEqual(first);
});

test("Cancel inside the window gives a template's route back as the template's", async () => {
  viewport(1024);
  const transport = routingToDrafts();
  await client.item("one");

  draw();
  await choose("research");
  await screen.findByRole("button", { name: /for this route$/ });
  const before = checked();
  expect(before.join(" ")).toContain("research");

  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(screen.queryByText("and then")).toBeNull());
  expect(checked()).toEqual(before);

  await commit();
  await vi.waitFor(async () =>
    expect(await routesSent(transport)).toHaveLength(2),
  );
  const [first, second] = await routesSent(transport);
  expect(first).toEqual(expect.objectContaining({ template: RESEARCH.id }));
  expect(second).toEqual(first);
});

test("a route called off anywhere says so on the routed state, not that it is sending", async () => {
  routedPending(60_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  expect(await screen.findByText("and then")).toBeDefined();

  // As the status line, a row's window or the log would.
  await cancelRouting("u", "one", "Vault");
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));

  expect(screen.getByText("and then")).toBeDefined();
  expect(screen.queryByText(/Sending to Vault/)).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("Routing cancelled");
});

test("Cancel while the pool retries calls the route off and stays on the routed state", async () => {
  routedPending(-1_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() =>
    expect(firings.open.map((one) => one.record)).toEqual(["u"]),
  );
  firings.retrying("u");

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));

  expect(screen.getByText("and then")).toBeDefined();
  expect(screen.queryByText(/Sending to Vault/)).toBeNull();
  expect(screen.getByRole("status").textContent).toContain("Routing cancelled");
});

test("the item's link preview is a link beside the steps", async () => {
  viewport(1024);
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
      default:
        return json(200, { values: [] });
    }
  });
  await client.settings.load();

  drawAbout({ text: "read https://a.example/post" });

  const preview = (await screen.findByText("A post")).closest("a");
  expect(preview?.getAttribute("href")).toBe("https://a.example/post");
  expect(preview?.getAttribute("target")).toBe("_blank");
});

test("offers nothing once the window has closed, while the delivery is attempted", async () => {
  routedPending(1_200);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();

  expect(await screen.findByRole("button", { name: "Cancel" })).toBeDefined();
  await vi.waitFor(
    () => expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
    { timeout: 3_000 },
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  expect(firings.open.map((one) => one.record)).toEqual(["u"]);
});

test("offers cancel once the pool says it will try the delivery again", async () => {
  routedPending(-1_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() =>
    expect(firings.open.map((one) => one.record)).toEqual(["u"]),
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();

  firings.retrying("u");

  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/routing/u/cancel");
  });
  await vi.waitFor(() => expect(firings.open).toHaveLength(0));
});

test("the offer goes once the route lands", async () => {
  routedPending(60_000);
  await client.item("one");

  draw();
  await choose(/Vault/);
  await commit();
  expect(await screen.findByRole("button", { name: "Cancel" })).toBeDefined();

  // What the status line does on reading the landing from the log.
  firings.closed("u");

  await vi.waitFor(() =>
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull(),
  );
  expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
});

/** Where it landed is the log's to say; until then it is a route in flight. */
test("draws the route in flight with its window, and stays for a second place", async () => {
  routing({
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: UNTIL,
    state: "pending",
    target: aTarget,
  });

  draw();
  await choose(/Vault/);
  await commit();

  await stayed();
  expect(firings.open.at(-1)).toMatchObject({
    record: "r",
    item: "one",
    name: "Vault",
    until: Date.parse(UNTIL),
    href: "/items/one",
  });
  expect(notices.shown).toHaveLength(0);

  await choose("Route it somewhere else too");
  await choose(/Vault/);
  await commit();
  await vi.waitFor(() => {
    expect(
      asked().filter((each) => each === "POST /v1/items/one/route"),
    ).toHaveLength(2);
  });
});

/** The next unprocessed item in the queue's order, which is what a queue worked from one end is. */
test("advances to the next item in the queue after a decision, and esc returns selected", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("one"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(left()).toBe("/");

  await fireEvent.keyDown(window, { key: "]" });
  expect(left()).toBe("/items/two/process");
  await fireEvent.keyDown(window, { key: "[" });
  expect(left()).toBe("/items/two/process");

  await choose("Manual");
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

/** A decision takes the item off the queue first; the row after it is still the one to go to. */
test("advances to the row after this one, not the top of the queue", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("zero"), anItem("one"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

/** An item that was never on the queue — reached from the feed — goes on from the top. */
test("goes to the first queued item after deciding one that was not on the queue", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("zero"), anItem("two")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await vi.waitFor(() => {
    expect(left()).toBe("/items/zero/process");
  });
});

/** The queue is read a page at a time; the end of the page is not the end of the queue. */
test("reads the next page before returning to a queue that has more", async () => {
  let pages = 0;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "POST /v1/items/one/mark-processed") {
      return json(200, {
        id: "rec",
        item: "one",
        at: WHEN,
        state: "delivered",
        target: { kind: "user" },
      });
    }
    if (route === "GET /v1/queue") {
      pages += 1;
      return pages === 1
        ? json(200, {
            values: [anItem("zero"), anItem("one")],
            next: "/v1/queue?after=one",
          })
        : json(200, { values: [anItem("two")] });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  await client.enter("queue");

  draw();
  await choose("Manual");
  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
});

test("returns to the queue when nothing is left", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      state: "delivered",
      target: aTarget,
    },
    [anItem("one")],
  );
  await client.enter("queue");

  draw();
  await choose("Manual");
  await vi.waitFor(() => {
    expect(left()).toBe("/");
  });
});

test("a refusal stays at the control, and the corner is left alone", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [APPEND] });
    }
    if (route === "POST /v1/items/one/route") {
      return json(400, { error: { code: "arguments-invalid" } });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  await commit();

  await screen.findByText(/that destination needs different arguments/);
  expect(left()).toBeUndefined();
  expect(notices.shown).toHaveLength(0);
});

test("asks for the preview once the place is settled, and not before", async () => {
  serving([aDestination()]);

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");

  // A required argument is still empty: there is nothing to preview yet.
  await new Promise((done) => setTimeout(done, 500));
  expect(asked()).not.toContain("POST /v1/items/one/route/preview");

  await fireEvent.input(directory, { target: { value: "inbox" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(asked()).toContain("POST /v1/items/one/route/preview");
  // The label is `preview`, and nothing says who writes.
  expect(screen.queryByText(/would write/)).toBeNull();
});

test("asks again when the decision under it changes, keeping the last answer meanwhile", async () => {
  let answered = 0;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "POST /v1/items/one/route/preview") {
      answered += 1;
      return json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: `# for ${answered === 1 ? "inbox" : "drafts"}\n`,
          truncated: false,
        },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  await screen.findByText(/# for inbox/);

  await fireEvent.input(directory, { target: { value: "drafts" } });
  // Still up while the next one is on its way.
  expect(screen.getByText(/# for inbox/)).toBeDefined();

  expect(await screen.findByText(/# for drafts/)).toBeDefined();
  expect(answered).toBe(2);
});

test("drops a preview that resolves after the decision moved on", async () => {
  const releases: ((value: Response) => void)[] = [];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "POST /v1/items/one/route/preview") {
      return new Promise<Response>((resolve) => releases.push(resolve));
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  await vi.waitFor(() => {
    expect(releases).toHaveLength(1);
  });

  // The person types on while the request is out.
  await fireEvent.input(directory, { target: { value: "drafts" } });
  releases[0]?.(
    json(200, {
      kind: "previewed",
      content: {
        mediaType: "text/markdown",
        text: "# for inbox\n",
        truncated: false,
      },
    }),
  );

  await vi.waitFor(() => {
    expect(releases).toHaveLength(2);
  });
  expect(screen.queryByText(/# for inbox/)).toBeNull();
});

test("says what a preview would write that it cannot show", async () => {
  serving([aDestination()], undefined, {
    kind: "previewed",
    content: { mediaType: "application/pdf", truncated: false },
  });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(/application\/pdf/)).toBeDefined();
});

test("clears a failed preview's message when the next one succeeds", async () => {
  let fail = true;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "POST /v1/items/one/route/preview") {
      if (fail) {
        fail = false;
        return json(422, {
          error: { code: "arguments-invalid", facts: {} },
        });
      }
      return json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: "# a thought\n",
          truncated: false,
        },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();
  await choose(/Vault/);
  const directory = await screen.findByLabelText("directory");
  await fireEvent.input(directory, { target: { value: "inbox" } });
  expect(
    await screen.findByText(/that destination needs different arguments/),
  ).toBeDefined();

  await fireEvent.input(directory, { target: { value: "drafts" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(
    screen.queryByText(/that destination needs different arguments/),
  ).toBeNull();
});

test("draws a kind that offers no preview as such, and still routes", async () => {
  serving([aDestination()], undefined, { kind: "not-offered" });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(NO_PREVIEW_OFFERED)).toBeDefined();

  await commit();
  await stayed();
});

test("says a destination that could not be reached, and routing is still available", async () => {
  serving([aDestination()], undefined, {
    kind: "unreachable",
    detail: "the vault is asleep",
  });

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  // In plain ink: the destination being asleep is ordinary, not a failure.
  const said = await screen.findByText("out of reach");
  expect(said.className).not.toContain("text-danger");
  expect(held(screen.getByRole("button", { name: "Route" }))).toBe(false);
});

/** The head line the schema-driven form's arguments name, above the preview. */
test("the preview's head says the destination and the full place it names", async () => {
  serving([aDestination()]);

  draw();
  await choose(/Vault/);
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.getByText("Vault / inbox")).toBeDefined();
});

test("a preview whose arguments name no place heads nothing, rather than an undefined one", async () => {
  serving([aDestination()], {
    kind: "described",
    capabilities: [
      {
        name: "create",
        accepts: ["text"],
        argumentsSchema: {
          type: "object",
          properties: { title: { type: "string" } },
        },
      },
    ],
  });

  draw();
  await choose(/Vault/);

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.queryByText(/Vault \//)).toBeNull();
  expect(screen.queryByText(/undefined/)).toBeNull();
});

/** A destination whose place is the typed line, with a preview to head. */
function servingLinedPreview(entries: readonly Record<string, unknown>[] = []) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
    }
    if (route.endsWith("/candidates")) {
      const scope = new URL(request.url).searchParams.get("scope");
      return json(200, scope === null ? answered(entries) : answered([]));
    }
    if (route === "POST /v1/items/one/route/preview") {
      return json(200, {
        kind: "previewed",
        content: {
          mediaType: "text/markdown",
          text: "# a thought\n",
          truncated: false,
        },
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

/** The name a blank leaf would get is the same code the line forecasts with. */
test("the preview's head says the full path the typed line names", async () => {
  servingLinedPreview([]);

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "research/" } });

  expect(await screen.findByText(/# a thought/)).toBeDefined();
  expect(screen.getByText("Vault / research/a-thought.md")).toBeDefined();
});

/** The two layouts, by width: asserted as the classes that make them. */
test("stacks below the wide breakpoint and takes two columns from it", async () => {
  serving([aDestination()]);

  const { container } = draw();
  const frame = container.firstElementChild as HTMLElement;

  expect(frame.className).toContain("flex-col");
  expect(frame.className).toContain(
    "wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
  );
  const item = screen.getByRole("region", { name: "item" });
  expect(item.className).toContain("border-r");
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
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
    }
    if (route.endsWith("/candidates")) {
      return json(200, { kind: "unreachable", detail: "not mounted" });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "drafts/" } });

  await screen.findByText("best effort");
  expect(screen.getByLabelText("under")).toBeDefined();
});

/**
 * The `where` step answers what became of the item, and a configured
 * destination is only the commonest answer. The other two are the shell's own.
 */
test("offers manual and discard below the destinations", async () => {
  serving([aDestination()]);
  draw();

  await screen.findByRole("button", { name: /Vault/ });
  await screen.findByRole("button", { name: "Manual" });
  await screen.findByRole("button", { name: "Discard" });
});

test("taking discard archives the item, closes, and offers it back", async () => {
  const transport = serving([aDestination()]);
  draw();

  await choose("Discard");

  await vi.waitFor(() => {
    expect(left()).toBe("/");
  });
  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/archive",
    );
  });

  const said = notices.shown.at(-1);
  expect(said?.what).toBe("discarded");
  expect(said?.alarm).toBeUndefined();
  expect(said?.offer?.label).toBe("undo");
});

test("taking the offer unarchives it", async () => {
  const transport = serving([aDestination()]);
  draw();

  await choose("Discard");
  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/archive",
    );
  });

  notices.take(notices.shown.at(-1)?.id as string);

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/unarchive",
    );
  });
});

test("discard is typed like any other entry", async () => {
  const transport = serving([aDestination()]);
  draw();

  const line = await screen.findByRole("combobox", {
    name: "what became of it",
  });
  await fireEvent.input(line, { target: { value: "disc" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/archive",
    );
  });
});

/**
 * The two the shell invents are names in the same list, so a destination can
 * collide with one. The existing rule holds: it takes nothing and says how many
 * matched, rather than preferring either the pool's entry or its own.
 */
test("a destination that shares a prefix with one of the two takes nothing", async () => {
  const transport = serving([aDestination({ name: "discography" })]);
  draw();

  const line = await screen.findByRole("combobox", {
    name: "what became of it",
  });
  await fireEvent.input(line, { target: { value: "disc" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  expect(screen.getByRole("button", { name: "discography" })).toBeDefined();
  expect(screen.getByRole("button", { name: "Discard" })).toBeDefined();
  expect(sentTo(transport).map(routeOf)).not.toContain(
    "POST /v1/items/one/archive",
  );
});

test("an entry that cannot apply stays in the list and says why", async () => {
  serving([aDestination()]);
  draw(
    aCapture({
      archived: { archivedAt: WHEN },
      routing: { records: 1, pending: 0, to: [{ kind: "user" }] },
    }),
  );

  const discard = await screen.findByRole("button", { name: "Discard" });
  const manual = await screen.findByRole("button", { name: "Manual" });

  expect(held(discard)).toBe(true);
  expect(discard.getAttribute("title")).toContain("already discarded");
  expect(held(manual)).toBe(true);
  expect(manual.getAttribute("title")).toContain("already marked");
});

/** The row's `done` field, moved to where the decision is made. */
/** The `otherwise` band acts at once, as the row does: no note, no second step. */
test("manual marks processed at once, says so with an undo, and advances", async () => {
  const transport = serving([aDestination()]);
  draw();

  await choose("Manual");

  await vi.waitFor(() => {
    expect(left()).toBe("/");
  });
  const marked = sentTo(transport).find(
    (request) => routeOf(request) === "POST /v1/items/one/mark-processed",
  );
  expect(await marked?.json()).toEqual({});
  expect(screen.queryByLabelText("where it went")).toBeNull();
  expect(notices.shown.at(-1)?.what).toBe("manual");
  expect(notices.shown.at(-1)?.offer?.label).toBe("undo");
});

/**
 * Once `process` is the only way out of the queue, a composer that refuses to
 * open offline is a queue that cannot be drained offline.
 */
test("with the pool out of reach the composer opens and discards", async () => {
  const transport = serving([aDestination()]);
  online(false);

  draw();

  const vault = await screen.findByRole("button", { name: /Vault/ });
  const manual = await screen.findByRole("button", { name: "Manual" });
  expect((vault as HTMLButtonElement).disabled).toBe(true);
  expect(vault.textContent).toContain("pool out of reach");
  expect(held(manual)).toBe(true);

  const discard = await screen.findByRole("button", { name: "Discard" });
  expect(held(discard)).toBe(false);

  await choose("Discard");
  await vi.waitFor(() => {
    expect(left()).toBe("/");
  });

  online(true);
  await vi.waitFor(() => {
    expect(sentTo(transport).map(routeOf)).toContain(
      "POST /v1/items/one/archive",
    );
  });
});

test("the surface's tags are offered whatever the pool is doing", async () => {
  serving([aDestination()]);
  online(false);
  draw();

  await addingTag();
});

/**
 * `esc` leaves the surface with the row still selected, and the decision is
 * stepped back by `change` rather than by it. From a field, the first press
 * leaves the field.
 */
test("esc returns to the queue with the item selected, once the caret is out of a field", async () => {
  serving([aDestination()]);
  draw();

  await choose(/Vault/);
  await described();

  const directory = screen.getByLabelText("directory");
  directory.focus();
  await fireEvent.keyDown(directory, { key: "Escape" });
  expect(left()).toBeUndefined();
  expect(document.activeElement).not.toBe(directory);

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
  expect(left()).toBe("/");
});

const RECORDED = {
  id: "r",
  item: "one",
  at: "2026-09-03T10:00:00.000Z",
  state: "delivered",
  target: aTarget,
};

/** Every way off the page, which the one guard asks about while a route is begun. */
const STEPPED = { state: { trail: { within: false, steps: 1 } } };
const REPLACED = { replaceState: true };

/**
 * Every way off the page, which asks while a route is begun, and where Leave
 * then goes: the same place, carrying what the way itself carried.
 */
const WAYS_OUT: readonly (readonly [
  string,
  () => Promise<unknown>,
  { to: string; with: unknown } | "back",
])[] = [
  [
    "esc",
    () => fireEvent.keyDown(window, { key: "Escape" }),
    { to: "/", with: REPLACED },
  ],
  ["×", async () => heading.current?.out?.run(), { to: "/", with: REPLACED }],
  [
    "[",
    () => fireEvent.keyDown(window, { key: "[" }),
    { to: "/items/zero/process", with: STEPPED },
  ],
  [
    "]",
    () => fireEvent.keyDown(window, { key: "]" }),
    { to: "/items/two/process", with: STEPPED },
  ],
  ["the menu", () => goto(resolve("/feed")), { to: "/feed", with: undefined }],
  ["the system's back", () => Promise.resolve(goneBack()), "back"],
];

async function begun() {
  routing(RECORDED, [anItem("zero"), aCapture(), anItem("two")]);
  await client.enter("queue");
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);
  went.to = [];
  went.with = [];
}

for (const [way, take, then] of WAYS_OUT) {
  test(`${way} asks before leaving a route begun and not sent`, async () => {
    await begun();

    await take();

    expect(await screen.findByRole("dialog")).toBeDefined();
    expect(left()).toBeUndefined();
    await fireEvent.click(screen.getByRole("button", { name: "Stay" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(left()).toBeUndefined();
  });

  test(`${way}, answered Leave, goes where it would have`, async () => {
    const back = vi.spyOn(history, "go").mockImplementation(() => {});
    try {
      await begun();
      await take();
      await fireEvent.click(
        await screen.findByRole("button", { name: "Leave" }),
      );

      await vi.waitFor(() => {
        if (then === "back") expect(back).toHaveBeenCalledWith(-1);
        else {
          expect(left()).toBe(then.to);
          expect(went.with.at(-1)).toEqual(then.with);
        }
      });
    } finally {
      back.mockRestore();
    }
  });
}

test("Next item after a route moves on without asking", async () => {
  routing(RECORDED, [aCapture(), anItem("two")]);
  await client.enter("queue");
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);
  await commit();
  await fireEvent.click(
    await screen.findByRole("button", { name: "Next item" }),
  );

  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("a decision made on the page moves on without asking", async () => {
  routing(RECORDED, [aCapture(), anItem("two")]);
  await client.enter("queue");
  draw();
  await choose(/Vault/);
  await screen.findByText(/Append/i);

  await choose("Manual");

  await vi.waitFor(() => {
    expect(left()).toBe("/items/two/process");
  });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("esc leaves at once, asking nothing, where nothing was entered", async () => {
  serving([aDestination()]);
  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("esc asks before leaving once a destination was chosen, and leave leaves", async () => {
  serving([aDestination()]);
  draw();
  await choose(/Vault/);
  await described();

  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.getByRole("dialog")).toBeDefined();
  expect(left()).toBeUndefined();

  await fireEvent.click(screen.getByRole("button", { name: "Leave" }));
  expect(left()).toBe("/");
});

test("cancelling the question, with a second esc, returns to the composer intact", async () => {
  serving([aDestination()]);
  draw();
  await choose(/Vault/);
  const directory = await described();
  await fireEvent.input(directory, { target: { value: "notes" } });

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  // The press is the dialog's: nothing behind it leaves, and the browser
  // answers it with `cancel`, which jsdom does not send.
  expect(screen.getByRole("dialog")).toBeDefined();
  expect(left()).toBeUndefined();
  await fireEvent(screen.getByRole("dialog"), new Event("cancel"));

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
  expect((screen.getByLabelText("directory") as HTMLInputElement).value).toBe(
    "notes",
  );

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
});

test("esc leaves at once where the words were opened and left as they were", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });
  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.keyDown(window, { key: "e" });
  const words = await screen.findByLabelText("words");
  await fireEvent.keyDown(words, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("a rewrite of the words is a change", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });
  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.keyDown(window, { key: "e" });
  const words = await screen.findByLabelText("words");
  await fireEvent.input(words, { target: { value: "something else" } });
  await fireEvent.keyDown(words, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.getByRole("dialog")).toBeDefined();
  expect(left()).toBeUndefined();
});

test("words put back, by restore or by typing them again, are nothing to lose", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });
  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "something else" },
  });
  await choose("Restore");
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("words typed back to what the capture says are nothing to lose", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });
  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await choose("Edit");
  const words = await screen.findByLabelText("words");
  await fireEvent.input(words, { target: { value: "something else" } });
  await fireEvent.input(words, { target: { value: "a note" } });
  await fireEvent.keyDown(words, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("a destination given back is nothing to lose", async () => {
  servingVault([]);
  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.keyDown(line, { key: "Backspace" });
  await screen.findByRole("combobox", { name: "what became of it" });
  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("words a route carried are nothing to lose after it", async () => {
  serving([aDestination()]);
  draw();

  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });
  await choose("Use these words");
  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();
  await stayed();

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

test("a press outside the question returns to the composer", async () => {
  serving([aDestination()]);
  draw();
  await choose(/Vault/);
  await described();

  await fireEvent.keyDown(window, { key: "Escape" });
  await fireEvent.click(
    screen.getByRole("dialog").querySelector<HTMLElement>(".bg-veil")!,
  );

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
});

test("esc in the place line steps back where a row was walked to as well", async () => {
  servingLinedPreview([]);
  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "research/new" } });
  await fireEvent.keyDown(line, { key: "ArrowDown" });
  await fireEvent.keyDown(line, { key: "Escape" });

  expect((line as HTMLInputElement).value).toBe("research/");
  expect(left()).toBeUndefined();
});

test("esc that ends a composition in the place line leaves the path alone", async () => {
  servingLinedPreview([]);
  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "research/new" } });
  await fireEvent.keyDown(line, { key: "Escape", isComposing: true });

  expect((line as HTMLInputElement).value).toBe("research/new");
});

test("esc in the place line steps back a segment and does not leave", async () => {
  servingLinedPreview([]);
  drawAbout({ text: "a thought" });
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "research/new" } });
  await fireEvent.keyDown(line, { key: "Escape" });

  expect((line as HTMLInputElement).value).toBe("research/");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBeUndefined();
});

test("a tag added in the composer is not a draft", async () => {
  serving([aDestination()]);
  draw();
  await screen.findByRole("button", { name: /Vault/ });
  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "research" } });
  await fireEvent.keyDown(line, { key: "Enter" });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/tag");
  });

  await fireEvent.keyDown(window, { key: "Escape" });

  expect(screen.queryByRole("dialog")).toBeNull();
  expect(left()).toBe("/");
});

/** One press does one thing: putting a field away is not leaving the surface. */
test("esc leaving the tag field leaves the surface where it was", async () => {
  serving([aDestination()]);
  draw();

  await choose(/Vault/);
  await described();
  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "resea" } });

  await fireEvent.keyDown(line, { key: "Escape" });

  expect(left()).toBeUndefined();
  expect(within(settled()).getByText("Vault")).toBeDefined();
  // And what was half-typed is dropped rather than applied by the blur.
  expect(asked()).not.toContain("POST /v1/items/one/tag");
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
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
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
      return json(200, { kind: "described", capabilities: [CREATE_OR_APPEND] });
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

/** A destination that says where a field starts is answered: it starts there. */
test("draws a field's default and sends it", async () => {
  const transport = serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_DEFAULT],
  });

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
  serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_DEFAULT],
  });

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

/**
 * A template's arguments *are* the decision it saved. A default written into a
 * field it left empty would commit as a correction of it, and the record would
 * stop naming the template.
 */
test("leaves a template's own arguments alone", async () => {
  const transport = pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    if (route === "GET /v1/items/one/route/resolve") {
      return json(200, {
        destination: VAULT,
        capability: "create",
        arguments: { directory: "research/2026-09-04" },
      });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [CREATE_WITH_DEFAULT],
      });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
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

/** The label and what it holds, since the modal's own chrome says the capture too. */
/** The head draws the words this delivery carries; `edit` opens them in place. */
const head = () => screen.getByText(/a note/, { selector: "div" });

test("the head draws the capture, read-only until edit", async () => {
  serving([aDestination()]);

  draw();

  expect(head()).toBeTruthy();
  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.getByRole("button", { name: "Edit" })).toBeDefined();
});

test("edit opens the capture's words in a box, and routing sends what was typed", async () => {
  serving([aDestination()]);

  draw();
  await choose("Edit");

  const field = (await screen.findByLabelText("words")) as HTMLTextAreaElement;
  expect(field.value).toBe("a note");
  expect(field.className).toContain("border");
  // Hidden meanwhile: the two words under the box are the way out.
  expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  expect(screen.getByRole("button", { name: "Restore" })).toBeDefined();

  await fireEvent.input(field, { target: { value: "a note, tidied" } });
  await choose("Use these words");
  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.getByText("a note, tidied")).toBeDefined();

  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "inbox" },
    content: { text: "a note, tidied" },
  });
});

/** The item page is where words are edited; a double tap here edits nothing. */
test("e opens editing too, and no double click on the words does", async () => {
  serving([aDestination()]);

  draw();
  await fireEvent.keyDown(window, { key: "e" });
  expect(await screen.findByLabelText("words")).toBeDefined();

  await choose("Use these words");
  expect(screen.queryByLabelText("words")).toBeNull();

  const words = head();
  await fireEvent.dblClick(words);
  await tick();
  expect(screen.queryByLabelText("words")).toBeNull();

  viewport(390);
  try {
    await fireEvent.dblClick(words);
    await tick();
    expect(screen.queryByLabelText("words")).toBeNull();
  } finally {
    viewport(1024);
  }
});

/** A place in one vault means nothing in another; words are not about the destination at all. */
test("changing destination keeps the words and clears the arguments", async () => {
  serving([aDestination(), aDestination({ id: BOARD, name: "Board" })]);

  draw();
  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });
  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });

  await choose("change");
  await choose("Board");
  await described();

  expect(
    ((await screen.findByLabelText("words")) as HTMLTextAreaElement).value,
  ).toBe("a note, tidied");
  expect(
    ((await screen.findByLabelText("directory")) as HTMLInputElement).value,
  ).toBe("");
});

/** A preview of words that have since changed is indistinguishable from a good one. */
test("the preview is asked for again when the words change, with the words it would carry", async () => {
  const transport = serving([aDestination()], {
    kind: "described",
    capabilities: [APPEND],
  });

  draw();
  await choose("Vault");
  await screen.findByText(/# a thought/);
  const previews = () =>
    sentTo(transport).filter(
      (request) => routeOf(request) === "POST /v1/items/one/route/preview",
    );
  expect(previews()).toHaveLength(1);

  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });

  await vi.waitFor(() => {
    expect(previews()).toHaveLength(2);
  });
  const asking = await previews().at(-1)?.clone().json();
  expect(asking).toMatchObject({ content: { text: "a note, tidied" } });
});

/** No rule invented here: a capture carrying assets and no text is already legitimate. */
test("an empty rewrite sends the words the payload schema allows", async () => {
  serving([aDestination()]);

  draw();
  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "" },
  });
  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "inbox" },
    content: {},
  });
});

/** The presence of `content` on the record is the claim that somebody rewrote it. */
test("opening the words and typing nothing carries nothing", async () => {
  serving([aDestination()]);

  draw();
  await choose("Edit");
  await screen.findByLabelText("words");
  await choose("Use these words");

  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "inbox" },
  });
});

test("restoring the capture's words draws them again and carries nothing", async () => {
  serving([aDestination()]);

  draw();
  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });

  await choose("Restore");

  expect(screen.queryByLabelText("words")).toBeNull();
  expect(head()).toBeTruthy();

  await choose("Vault");
  await described();
  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "create",
    arguments: { directory: "inbox" },
  });
});

/**
 * The one chord that fires with the caret in a field: the decision is finished
 * where the words are, and reaching for the mouse to send it is the gesture
 * this surface exists to spare.
 */
test("⌘⏎ routes from inside a field, where esc only leaves the field", async () => {
  serving([aDestination()], { kind: "described", capabilities: [APPEND] });

  draw();
  await choose(/Vault/);
  await vi.waitFor(() => {
    expect(held(screen.getByRole("button", { name: "Route" }))).toBe(false);
  });

  await fireEvent.keyDown(window, { key: "e" });
  const words = await screen.findByLabelText("words");
  words.focus();

  // The first press leaves the field; the editor is still open behind it.
  await fireEvent.keyDown(words, { key: "Escape" });
  expect(document.activeElement).not.toBe(words);
  expect(screen.queryByLabelText("words")).not.toBeNull();

  words.focus();
  await fireEvent.keyDown(words, { key: "Enter", metaKey: true });
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
});

/** Nowhere to send it is a refusal, and a refused command has no key either. */
test("⌘⏎ sends nothing while no destination is taken", async () => {
  serving([aDestination()]);

  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.keyDown(window, { key: "Enter", metaKey: true });
  await tick();
  expect(asked()).not.toContain("POST /v1/items/one/route");
});

/** A pool that answers everything at once except the one route held open. */
function holding(held: string) {
  const releases: ((value: Response) => void)[] = [];
  pool((request) => {
    const route = routeOf(request);
    if (route === held) {
      return new Promise<Response>((resolve) => releases.push(resolve));
    }
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE] });
    }
    if (route === "POST /v1/items/one/route/preview") {
      return json(200, {
        kind: "previewed",
        content: { mediaType: "text/markdown", text: "# a thought\n" },
      });
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
  return releases;
}

const section = (name: string) =>
  document.querySelector<HTMLElement>(`[data-step="${name}"]`)!;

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

test("a preview being asked for stands in the block it will fill", async () => {
  holding("POST /v1/items/one/route/preview");
  draw();
  await choose(/Vault/);
  await fireEvent.input(await described(), { target: { value: "inbox" } });

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route/preview");
  });
  expect(section("check").querySelector("[data-asking]")).not.toBeNull();
  expect(screen.queryByText(/# a thought/)).toBeNull();
});

test("routing is said on route itself, and nothing appears under the sections", async () => {
  const releases = holding("POST /v1/items/one/route");
  draw();
  await choose(/Vault/);
  await fireEvent.input(await described(), { target: { value: "inbox" } });
  await commit();

  const button = screen.getByRole("button", { name: "Route" });
  await vi.waitFor(() => {
    expect(button.getAttribute("aria-busy")).toBe("true");
  });
  expect(screen.queryByText("routing…")).toBeNull();

  releases.forEach((release) =>
    release(
      json(200, { id: "r", item: "one", state: "delivered", target: {} }),
    ),
  );
  expect(
    await screen.findByRole("button", { name: "Next item" }),
  ).toBeDefined();
});

test("a browse being asked stands the mark where its entries will be", async () => {
  let answer!: (response: Response) => void;
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "kanban" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities: [CREATE_ASKABLE] });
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

test("draws the item's tags in the composer alone, not in the head", async () => {
  serving([aDestination()]);
  const tagged = aCapture({ tags: [{ name: "seedling", addedAt: WHEN }] });

  draw(tagged);
  await screen.findByText("tags");

  expect(screen.getAllByText("seedling")).toHaveLength(1);
});

test("the tags section is open with no tags, its + drawn", async () => {
  serving([aDestination()]);

  draw();

  await screen.findByText("tags");
  expect(screen.getByRole("button", { name: "Add a tag" })).toBeDefined();
});

test("a template whose destination is disabled says so", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ retired: true })] });
    }
    if (route === "GET /v1/templates") return json(200, { values: [RESEARCH] });
    return json(404, { error: { code: "unknown-route" } });
  });

  draw();

  const option = await screen.findByRole("button", { name: /research/ });
  expect(option.textContent).toContain("its destination is disabled");
});

/** The settling wait is a wait on the preview too: what is up answers a decision that no longer stands. */
test("the asking mark stands from the keystroke, before the next preview is asked", async () => {
  const transport = serving([aDestination()], {
    kind: "described",
    capabilities: [APPEND],
  });

  draw();
  await choose("Vault");
  await screen.findByText(/# a thought/);
  const previews = () =>
    sentTo(transport).filter(
      (request) => routeOf(request) === "POST /v1/items/one/route/preview",
    );
  expect(section("check").querySelector("[data-asking]")).toBeNull();

  await choose("Edit");
  await fireEvent.input(await screen.findByLabelText("words"), {
    target: { value: "a note, tidied" },
  });

  expect(previews()).toHaveLength(1);
  expect(section("check").querySelector("[data-asking]")).not.toBeNull();
  expect(screen.getByText(/# a thought/)).toBeDefined();

  await vi.waitFor(() => {
    expect(previews()).toHaveLength(2);
  });
  await vi.waitFor(() => {
    expect(section("check").querySelector("[data-asking]")).toBeNull();
  });
});

test("says where the item has gone already, on one line under its stamp", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/items/one/routing") {
      return json(200, {
        values: [
          {
            id: "r1",
            item: "one",
            at: WHEN,
            state: "delivered",
            target: {
              kind: "destination",
              destination: VAULT,
              capability: "create-or-append",
              arguments: { path: "journal/deep/2026-09-13.md" },
            },
          },
        ],
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });

  draw(
    aCapture({
      routing: {
        records: 1,
        pending: 0,
        to: [{ kind: "destination", destination: VAULT }],
        templates: [],
      },
    }),
  );

  const place = await screen.findByText("…/2026-09-13.md");
  const line = place.closest<HTMLElement>(".truncate");
  if (line === null) throw new Error("the place is not on the routing line");
  // The destination is told from the place by weight, not by a mark between them.
  expect(within(line).getByText("Vault").tagName).toBe("STRONG");
  expect(line.getAttribute("title")).toBe("journal/deep/2026-09-13.md");
});

/** As the file kinds declare it: a folder and nothing a note is shaped by. */
const PLACE_ASSETS = {
  name: "place-assets",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    additionalProperties: false,
    "x-notemap-carries": "assets",
    properties: {
      directory: {
        type: "string",
        title: "Folder",
        "x-notemap-candidates": true,
        "x-notemap-path": "folders",
      },
      folder: { type: "string", enum: ["create", "require"] },
    },
  },
};

/** The markdown kinds' `create`, split into folders and a leaf, with its folder mode. */
const CREATE_SPLIT = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      directory: {
        type: "string",
        "x-notemap-candidates": true,
        "x-notemap-path": "folders",
      },
      filename: { type: "string", "x-notemap-path": "leaf" },
      folder: { type: "string", enum: ["create", "require"] },
    },
  },
};

/** A capture carrying a PDF, which is what "attachments only" is about. */
function aPaper() {
  return aCapture({
    payload: {
      type: "text",
      content: { text: "a note" },
      metadata: {},
      assets: [{ slot: "000", asset: "paper" }],
    },
    assets: [
      {
        id: "paper",
        filename: "paper.pdf",
        mime: "application/pdf",
        blob: "a".repeat(64),
        bytes: 3,
      },
    ],
  });
}

function servingCarrier(
  template?: Record<string, unknown>,
  resolved?: Record<string, unknown>,
  capabilities: readonly Record<string, unknown>[] = [
    CREATE_OR_APPEND,
    CREATE_SPLIT,
    PLACE_ASSETS,
  ],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route === "GET /v1/templates") {
      return json(200, { values: template === undefined ? [] : [template] });
    }
    if (route === "GET /v1/items/one/route/resolve" && resolved !== undefined) {
      return json(200, resolved);
    }
    if (route.endsWith("/description")) {
      return json(200, { kind: "described", capabilities });
    }
    if (route.endsWith("/candidates")) return json(200, answered([]));
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

test("offers attachments only where the item has attachments and the destination a carrier", async () => {
  servingCarrier();

  draw(aPaper());
  await choose(/Vault/);

  expect(
    await screen.findByRole("radio", { name: /Attachments only/ }),
  ).toBeDefined();
  const everything = screen.getByRole("radio", { name: "Everything" });
  expect(everything.getAttribute("aria-checked")).toBe("true");
});

test("does not offer attachments only for a capture with none", async () => {
  servingCarrier();

  draw();
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  expect(screen.queryByRole("radio", { name: /Attachments only/ })).toBeNull();
});

test("attachments only routes the carrier to the folder the line had typed", async () => {
  servingCarrier();

  draw(aPaper());
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "library/paper-notes.md" } });
  await choose(/Attachments only/);

  const folder = (await screen.findByRole("combobox", {
    name: "folder",
  })) as HTMLInputElement;
  expect(folder.value).toBe("library");
  expect(screen.queryByRole("combobox", { name: "place" })).toBeNull();

  await commit();

  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(await sent()).toContainEqual({
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
  });
});

test("taking everything gives the line back as it was, in the folder as it stands", async () => {
  servingCarrier();

  draw(aPaper());
  await choose(/Vault/);

  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "library/a.md" } });
  await choose(/Attachments only/);
  await screen.findByRole("combobox", { name: "folder" });
  await choose("Everything");

  const back = (await screen.findByRole("combobox", {
    name: "place",
  })) as HTMLInputElement;
  expect(back.value).toBe("library/a.md");
});

test("draws no edit while only the attachments go, and lets a rewrite go", async () => {
  servingCarrier();

  draw(aPaper());
  await choose(/Vault/);
  await screen.findByRole("combobox", { name: "place" });

  await fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  await fireEvent.input(screen.getByLabelText("words"), {
    target: { value: "rewritten" },
  });
  await choose(/Attachments only/);

  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();

  await commit();
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  const body = (await sent()).find(
    (each) =>
      (each as Record<string, unknown>)["capability"] === "place-assets",
  ) as Record<string, unknown>;
  expect(body).not.toHaveProperty("content");
});

const LIBRARY = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a81",
  name: "library",
  destination: VAULT,
  capability: "place-assets",
  arguments: { directory: "library" },
  folder: "create",
};

const FILED = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a82",
  name: "filed",
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research", filename: "a.md" },
  folder: "require",
};

const routeSent = async () => {
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  return sent();
};

test("a template placing the attachments alone draws attachments only taken, and commits as itself", async () => {
  servingCarrier(LIBRARY, {
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
  });

  draw(aPaper());
  await choose("library");

  const action = await screen.findByText("attachments only");
  expect(action.closest("[data-fact]")?.getAttribute("data-fact")).toBe(
    "action",
  );
  const placed = [...section("check").querySelectorAll("[data-fact]")]
    .filter((fact) => fact.getAttribute("data-fact") !== "template")
    .map((fact) => fact.querySelector("dd")?.textContent?.trim());
  expect(placed).toContain("library");

  await commit();
  expect(await routeSent()).toContainEqual({ template: LIBRARY.id });
});

/** Only the toggle used to let a rewrite go, so a template reached after one sent it. */
test("a rewrite made before taking an attachments-only template is neither drawn nor sent", async () => {
  servingCarrier(LIBRARY, {
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
  });

  draw(aPaper());
  await fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  await fireEvent.input(screen.getByLabelText("words"), {
    target: { value: "rewritten" },
  });
  await choose("library");
  await screen.findByRole("radio", { name: "Attachments only" });

  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.queryByText("rewritten")).toBeNull();

  await commit();
  const bodies = (await routeSent()) as Record<string, unknown>[];
  expect(bodies.every((body) => !("content" in body))).toBe(true);
});

test("attachments only keeps a create template's folder and its folder mode", async () => {
  servingCarrier(FILED, {
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research", filename: "a.md", folder: "require" },
  });

  draw(aPaper());
  await choose("filed");
  await choose("Attachments only");

  const folder = (await screen.findByRole("combobox", {
    name: "folder",
  })) as HTMLInputElement;
  expect(folder.value).toBe("research");

  await commit();
  expect(await routeSent()).toContainEqual({
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "research", folder: "require" },
  });
});

/** Back as it was, so nothing was corrected and it commits as the template. */
test("everything gives a create template back as itself", async () => {
  servingCarrier(FILED, {
    destination: VAULT,
    capability: "create",
    arguments: { directory: "research", filename: "a.md", folder: "require" },
  });

  draw(aPaper());
  await choose("filed");
  await choose("Attachments only");
  await screen.findByRole("combobox", { name: "folder" });
  await choose("Everything");

  await commit();
  expect(await routeSent()).toContainEqual({ template: FILED.id });
});

/** A board's two: both take the channel, and neither is a path, so the surface settles nothing. */
const BOARD_CREATE = {
  name: "create",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    required: ["channel"],
    properties: {
      channel: { type: "string", title: "channel" },
    },
  },
};

const BOARD_PLACE_ASSETS = {
  ...BOARD_CREATE,
  name: "place-assets",
  argumentsSchema: {
    ...BOARD_CREATE.argumentsSchema,
    "x-notemap-carries": "assets",
  },
};

function servingBoard() {
  return serving([aDestination({ id: BOARD, name: "Board", kind: "arena" })], {
    kind: "described",
    capabilities: [BOARD_CREATE, BOARD_PLACE_ASSETS],
  });
}

/** A kind that settles nothing offers the carrier under `do` rather than as a switch. */
test("a kind that settles nothing offers both capabilities for a capture with attachments", async () => {
  servingBoard();

  draw(aPaper());
  await choose(/Board/);

  expect(await screen.findByRole("radio", { name: "new note" })).toBeDefined();
  expect(screen.getByRole("radio", { name: "attachments only" })).toBeDefined();
  // The switch belongs to a kind that settles one; this one asks instead.
  expect(screen.queryByRole("radio", { name: /Attachments only/ })).toBeNull();
});

/**
 * Nothing for it to carry, so it is not a choice: with the other capability
 * alone the kind settles that one, and the place is asked at once.
 */
test("a capability carrying the attachments alone is not offered for a capture with none", async () => {
  servingBoard();

  draw();
  await choose(/Board/);

  expect(await screen.findByLabelText("channel")).toBeDefined();
  expect(screen.queryByRole("radio", { name: "attachments only" })).toBeNull();
  expect(screen.queryByRole("radio", { name: "new note" })).toBeNull();
});

/**
 * The one thing keeping the carrier in the list for an item with no
 * attachment: a template took it, so the form has fields to draw and the
 * decision commits as the template rather than as nothing.
 */
test("a template that placed the attachments alone still draws for a capture with none", async () => {
  servingCarrier(LIBRARY, {
    destination: VAULT,
    capability: "place-assets",
    arguments: { directory: "library" },
  });

  draw();
  await choose("library");

  const action = await screen.findByText("attachments only");
  expect(action.closest("[data-fact]")?.getAttribute("data-fact")).toBe(
    "action",
  );
  const placed = [...section("check").querySelectorAll("[data-fact]")]
    .filter((fact) => fact.getAttribute("data-fact") !== "template")
    .map((fact) => fact.querySelector("dd")?.textContent?.trim());
  expect(placed).toContain("library");

  await commit();
  expect(await routeSent()).toContainEqual({ template: LIBRARY.id });
});

/** The markdown kinds' line as they now declare it: a heading browsed given the note, and a shape. */
const CREATE_OR_APPEND_HEADED = {
  name: "create-or-append",
  accepts: ["text"],
  argumentsSchema: {
    type: "object",
    properties: {
      path: {
        type: "string",
        title: "place",
        "x-notemap-candidates": true,
        "x-notemap-path": true,
      },
      heading: {
        type: "string",
        title: "under",
        "x-notemap-candidates": true,
        "x-notemap-candidates-given": ["path"],
      },
      conversion: {
        type: "string",
        title: "as",
        enum: ["block", "list-item", "task"],
        default: "block",
      },
      frontmatter: {
        type: "string",
        enum: ["full", "none"],
        default: "none",
        "x-notemap-inherits": true,
        "x-notemap-when": [{ field: "conversion", is: ["block"] }],
      },
    },
  },
};

function servingHeadings(
  headings: (path: string) => Record<string, unknown> = (path) =>
    answered(
      path === "todo.md" ? [{ label: "## Templates", value: "Templates" }] : [],
    ),
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination({ kind: "filesystem" })] });
    }
    if (route.endsWith("/description")) {
      return json(200, {
        kind: "described",
        capabilities: [CREATE_OR_APPEND_HEADED],
      });
    }
    if (route.endsWith("/candidates")) {
      const query = new URL(request.url).searchParams;
      if (query.get("field") === "heading") {
        return json(200, headings(query.get("given[path]") ?? ""));
      }
      return json(200, answered([{ label: "todo.md", value: "todo.md" }]));
    }
    if (route === "POST /v1/items/one/route") {
      return json(200, {
        id: "r",
        item: "one",
        state: "delivered",
        target: {},
      });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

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

test("offers no frontmatter while the delivery is a task, and sends none", async () => {
  const transport = servingHeadings();

  drawAbout({ text: "a thought" });
  await choose(/Vault/);
  const line = await screen.findByRole("combobox", { name: "place" });
  await fireEvent.input(line, { target: { value: "todo.md" } });
  await screen.findByText("append here");

  await fireEvent.click(
    screen.getByRole("radio", { name: /^full/ }) as HTMLElement,
  );
  await fireEvent.click(screen.getByRole("radio", { name: "task" }));

  await vi.waitFor(() => {
    expect(screen.queryByRole("radio", { name: /^full/ })).toBeNull();
  });

  await commit();
  await vi.waitFor(async () => {
    const { arguments: sent } = await routed(transport);
    expect(sent).toMatchObject({ path: "todo.md", conversion: "task" });
    expect(sent).not.toHaveProperty("frontmatter");
  });
});

const ASKING = {
  ...RESEARCH,
  asked: { filename: { label: "name" } },
};

test("a template that asks draws the field open, gives it the caret, and commits as the template", async () => {
  servingTemplates([ASKING]);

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

test("a trigger tag typed in whose template asks takes the template, asking here", async () => {
  servingTemplates([ASKING]);

  draw();
  await choose(/Vault/);
  await described();

  const line = await addingTag();
  await fireEvent.input(line, { target: { value: "route/research" } });
  await fireEvent.keyDown(line, { key: "Enter" });

  expect(await screen.findByLabelText("filename")).toBeDefined();
  expect(left()).toBeUndefined();
  expect(asked()).not.toContain("POST /v1/items/one/tag");
});

/** The steps shown on a phone, in order: the one on screen is the one not hidden. */
const onScreen = () =>
  [...document.querySelectorAll("[data-step]")]
    .filter((one) => !one.classList.contains("hidden"))
    .map((one) => one.getAttribute("data-step"));

/** A capability whose arguments are only these, each a fixed set of values. */
function picking(properties: Record<string, Record<string, unknown>>) {
  return {
    kind: "described",
    capabilities: [
      {
        name: "create",
        accepts: ["text"],
        argumentsSchema: { type: "object", properties },
      },
    ],
  };
}

const ENUM = { type: "string", enum: ["full", "none"] };
const COLUMN = {
  type: "string",
  enum: ["Inbox", "Later"],
  "x-notemap-path": true,
};

const next = () => screen.queryByRole("button", { name: "Next" });

test("on a phone a how step holding one choice draws no Next until it holds a value, and moves on as it is picked", async () => {
  viewport(390);
  serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_ENUM],
  });
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["how"]));
  expect(next()).toBeNull();

  await choose("none");
  expect(onScreen()).toEqual(["place"]);
  expect(next()).not.toBeNull();

  await fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(onScreen()).toEqual(["how"]);
  await fireEvent.click(next()!);
  expect(onScreen()).toEqual(["place"]);
  viewport(1024);
});

test("on a phone a how step whose one choice has a default draws Next", async () => {
  viewport(390);
  serving(
    [aDestination()],
    picking({ frontmatter: { ...ENUM, default: "full" } }),
  );
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["how"]));
  await fireEvent.click(next()!);
  expect(onScreen()).toEqual(["place"]);
  viewport(1024);
});

test("on a phone the arrows change a one-choice how step's pick without moving on", async () => {
  viewport(390);
  serving([aDestination()], {
    kind: "described",
    capabilities: [CREATE_WITH_ENUM],
  });
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["how"]));
  await fireEvent.keyDown(
    screen.getByRole("radiogroup", { name: "frontmatter" }),
    {
      key: "ArrowRight",
    },
  );

  expect(onScreen()).toEqual(["how"]);
  expect(
    screen.getByRole("radio", { name: "none" }).getAttribute("aria-checked"),
  ).toBe("true");
  expect(next()).not.toBeNull();
  viewport(1024);
});

test("on a phone a pick that leaves a how step one choice does not move on", async () => {
  viewport(390);
  const shaped = {
    ...CREATE_OR_APPEND,
    argumentsSchema: {
      ...CREATE_OR_APPEND.argumentsSchema,
      properties: {
        ...CREATE_OR_APPEND.argumentsSchema.properties,
        frontmatter: ENUM,
        shape: ENUM,
      },
    },
  };
  servingCarrier(undefined, undefined, [shaped, CREATE_SPLIT, PLACE_ASSETS]);
  draw(aPaper());

  await choose(/Vault/);
  await vi.waitFor(() => expect(onScreen()).toEqual(["how"]));
  expect(screen.getAllByRole("radiogroup")).toHaveLength(3);
  expect(next()).not.toBeNull();

  await choose("Attachments only");
  expect(onScreen()).toEqual(["how"]);
  expect(next()).not.toBeNull();
  viewport(1024);
});

test("on a phone a single browsed place field keeps Next, though it holds a fixed set", async () => {
  viewport(390);
  serving(
    [aDestination()],
    picking({ column: { ...COLUMN, "x-notemap-candidates": true } }),
  );
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await screen.findByRole("combobox", { name: "column" });
  expect(next()).not.toBeNull();
  viewport(1024);
});

test("on a phone a how step holding more than one choice draws Next, and stays as one is picked", async () => {
  viewport(390);
  serving([aDestination()], picking({ frontmatter: ENUM, shape: ENUM }));
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["how"]));
  expect(next()).not.toBeNull();

  await fireEvent.click(
    within(screen.getByRole("radiogroup", { name: "shape" })).getByRole(
      "radio",
      { name: "none" },
    ),
  );
  expect(onScreen()).toEqual(["how"]);
  viewport(1024);
});

test("on a phone a place step holding one pick draws no Next until it holds a value, and moves on as it is picked", async () => {
  viewport(390);
  serving([aDestination()], picking({ column: COLUMN }));
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await screen.findByRole("radio", { name: "Later" });
  expect(next()).toBeNull();

  await choose("Later");
  expect(onScreen()).toEqual(["check"]);

  await fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(onScreen()).toEqual(["place"]);
  await fireEvent.click(next()!);
  expect(onScreen()).toEqual(["check"]);
  viewport(1024);
});

test("on a phone a place step holding more than one pick draws Next", async () => {
  viewport(390);
  serving(
    [aDestination()],
    picking({ column: COLUMN, lane: { ...COLUMN, enum: ["Top", "Bottom"] } }),
  );
  draw();

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  expect(next()).not.toBeNull();

  await choose("Later");
  expect(onScreen()).toEqual(["place"]);
  viewport(1024);
});

test("on a phone the steps come one at a time: where, then the place, then the check", async () => {
  viewport(390);
  serving([aDestination()]);
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(onScreen()).toEqual(["where"]);
  expect(screen.getByRole("button", { name: "Back" })).toHaveProperty(
    "disabled",
    true,
  );

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));

  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  expect(screen.getByRole("button", { name: "Route" })).toBeDefined();

  await fireEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(onScreen()).toEqual(["place"]);
});

test("on a phone back takes a step back before it leaves the route", async () => {
  const watching: { onclose: (() => void) | null; destroyed: boolean }[] = [];
  vi.stubGlobal(
    "CloseWatcher",
    class {
      onclose: (() => void) | null = null;
      destroyed = false;
      constructor() {
        watching.push(this);
      }
      destroy() {
        this.destroyed = true;
      }
    },
  );
  const open = () => watching.filter((one) => !one.destroyed);
  viewport(390);
  serving([aDestination()]);
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(open()).toHaveLength(0);

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);
  expect(open()).toHaveLength(1);

  open()[0]?.onclose?.();
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  open()[0]?.onclose?.();
  await vi.waitFor(() => expect(onScreen()).toEqual(["where"]));
  expect(open()).toHaveLength(0);
  vi.unstubAllGlobals();
});

test("on a phone a template that fixes its place goes from where to the check", async () => {
  viewport(390);
  servingTemplates();
  draw();

  await choose("research");
  await vi.waitFor(() => expect(onScreen()).toEqual(["check"]));
});

test("when wide every step is on the one surface", async () => {
  viewport(1440);
  serving([aDestination()]);
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(onScreen()).toEqual(["where", "how", "place", "check"]);
  expect(screen.queryByRole("button", { name: "Next" })).toBeNull();
});

test("on a phone the header says which step of how many, and a fact on the check opens its step", async () => {
  viewport(390);
  serving([aDestination()]);
  draw();

  await screen.findByRole("button", { name: "Vault" });
  expect(heading.current?.aside).toBe("where  1 of 4");
  expect(heading.current?.title).toBe("route");

  await choose("Vault");
  await vi.waitFor(() => expect(onScreen()).toEqual(["place"]));
  expect(heading.current?.aside).toBe("place  2 of 3");

  await fireEvent.click(screen.getByRole("button", { name: "Next" }));
  expect(onScreen()).toEqual(["check"]);

  await fireEvent.click(
    await screen.findByRole("button", { name: "Change destination" }),
  );
  await vi.waitFor(() => expect(onScreen()).toEqual(["where"]));
});

test("a place a template fixed is changed for one route, which then goes as a decision of its own", async () => {
  servingTemplates();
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

test("after routing the steps give way to the routed state, and Next item moves on", async () => {
  routing(
    {
      id: "r",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      until: new Date(Date.now() + 60_000).toISOString(),
      state: "pending",
      target: aTarget,
    },
    [aCapture(), aCapture({ id: "two" })],
  );
  await client.loadQueue();

  draw();
  await choose(/Vault/);
  await commit();

  expect(await screen.findByText("and then")).toBeDefined();
  await vi.waitFor(() => expect(heading.current?.title).toBe("routed"));
  expect(
    screen.getByRole("link", { name: /Open the item/ }).getAttribute("href"),
  ).toBe("/items/one");
  expect(screen.getByText(/Routing to Vault/)).toBeDefined();

  await fireEvent.click(screen.getByRole("button", { name: "Next item" }));
  await vi.waitFor(() => expect(left()).toBe("/items/two/process"));
});
