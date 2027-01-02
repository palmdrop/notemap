/**
 * What every test of the process surface shares: the schemas a destination
 * declares, the pools that serve them, and drawing and driving the surface.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, vi } from "vitest";
import {
  anItem,
  asked as sentTo,
  json,
  routeOf,
} from "@notemap/client/testing";
import { keyboard, online, viewport } from "$testing/dom";
import { asked, pool } from "$testing/pool";
import { notices } from "$lib/status/notices.svelte";
import { held as guarded } from "$lib/frame/leaving.svelte";
import { went } from "./app.fixture";
import Process from "./Process.svelte";

keyboard();

beforeEach(() => {
  went.guard = guarded;
});

afterEach(() => {
  went.with = [];
  notices.clear();
  online(true);
  went.to = [];
});

/** For a file about the steps, which are a phone's: called at its top. */
export function onPhone(): void {
  beforeEach(() => viewport(390));
}

/** Where the surface went when it was done: the queue, or the next item. */
export const left = () => went.to.at(-1);

/** The tag section is always open, so the `+` is there to press. */
export async function addingTag() {
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  return screen.getByRole("combobox", { name: "Add a tag" });
}

export const WHEN = "2026-09-04T10:00:00.000Z";

export const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";
export const BOARD = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a78";

export const TEXT = { type: "string" };
export const ENUM = { type: "string", enum: ["full", "none"] };
export const ASKABLE = { type: "string", "x-notemap-candidates": true };
const FOLDER_MODE = { type: "string", enum: ["create", "require"] };
export const DIRECTORY_REQUIRED = { required: ["directory"] };

/** A capability as a kind declares it: its name, and the arguments it takes, if any. */
export function capability(
  name: string,
  properties?: Record<string, Record<string, unknown>>,
  schema: Record<string, unknown> = {},
) {
  return {
    name,
    accepts: ["text"],
    ...(properties === undefined
      ? {}
      : { argumentsSchema: { type: "object", ...schema, properties } }),
  };
}

/** What a destination says it can do. */
export function describes(...capabilities: readonly Record<string, unknown>[]) {
  return { kind: "described", capabilities };
}

export const CREATE = capability(
  "create",
  { directory: TEXT, filename: TEXT },
  DIRECTORY_REQUIRED,
);

export const CREATE_ASKABLE = capability(
  "create",
  { directory: ASKABLE, filename: TEXT },
  DIRECTORY_REQUIRED,
);

export const CREATE_WITH_ENUM = capability(
  "create",
  { directory: TEXT, frontmatter: ENUM },
  DIRECTORY_REQUIRED,
);

/** The markdown kinds' switches, as they declare them: two that inherit, one offered only while tags go. */
export const CREATE_WITH_SWITCHES = capability(
  "create",
  {
    directory: TEXT,
    frontmatter: { ...ENUM, default: "none", "x-notemap-inherits": true },
    hashtags: { type: "boolean", default: false, "x-notemap-inherits": true },
    triggerTags: {
      type: "boolean",
      title: "trigger tags",
      "x-notemap-when": [
        { field: "frontmatter", is: ["full"] },
        { field: "hashtags", is: [true] },
      ],
    },
  },
  DIRECTORY_REQUIRED,
);

export const CREATE_WITH_DEFAULT = capability(
  "create",
  { directory: { ...TEXT, default: "inbox" }, filename: TEXT },
  DIRECTORY_REQUIRED,
);

export const APPEND = capability("append");

/** The line's fields, as the adapter declares them, titles and sentences and all. */
export const LINE = {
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
};

export const CREATE_OR_APPEND = capability("create-or-append", LINE);

/** What the route settled on, drawn where the destination line was. */
export function settled(): HTMLElement {
  return screen.getByRole("group", { name: "chosen" });
}

export function aDestination(overrides: Record<string, unknown> = {}) {
  return {
    id: VAULT,
    name: "Vault",
    kind: "filesystem",
    settings: {},
    retired: false,
    ...overrides,
  };
}

export const answered = (entries: readonly Record<string, unknown>[]) => ({
  kind: "answered",
  entries,
  truncated: false,
});

const PREVIEWED = {
  kind: "previewed",
  content: {
    mediaType: "text/markdown",
    text: "# a thought\n",
    truncated: false,
  },
};

/** What a pool serves; a route left out is one it does not know. */
export type Served = {
  readonly destinations?: readonly Record<string, unknown>[];
  readonly description?: Record<string, unknown>;
  /** The kinds the pool speaks, by name; left out, it does not say. */
  readonly kinds?: readonly string[];
  readonly templates?: readonly Record<string, unknown>[];
  /** What a taken template resolves to. */
  readonly resolved?: Record<string, unknown>;
  /** A browse's answer, by what it was asked. */
  readonly candidates?: (
    asked: URLSearchParams,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
  /** What the pool's records hold, by what it was asked; left out, nothing. */
  readonly remembered?: (
    asked: URLSearchParams,
  ) => Record<string, unknown> | Promise<Record<string, unknown>>;
  readonly preview?: Record<string, unknown>;
  /** The keys chosen in settings, read once the client is asked to load them. */
  readonly keys?: Record<string, string | null>;
};

/** A pool holding destinations, answering for whichever is taken, and taking every decision sent. */
export function serving({
  destinations = [aDestination()],
  description = describes(CREATE),
  kinds,
  templates = [],
  resolved,
  candidates,
  remembered,
  preview = PREVIEWED,
  keys,
}: Served = {}) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: destinations });
    }
    if (route === "GET /v1/destination-kinds" && kinds !== undefined) {
      return json(200, {
        values: kinds.map((name) => ({
          name,
          label: name,
          unit: "note",
          form: "folder",
          settingsSchema: {},
        })),
      });
    }
    if (route === "GET /v1/settings" && keys !== undefined) {
      return json(200, { values: [{ name: "keys", value: keys }] });
    }
    if (route === "GET /v1/templates") return json(200, { values: templates });
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "GET /v1/items/one/route/resolve" && resolved !== undefined) {
      return json(200, resolved);
    }
    if (route.endsWith("/description")) return json(200, description);
    if (route.endsWith("/candidates") && candidates !== undefined) {
      return Promise.resolve(
        candidates(new URL(request.url).searchParams),
      ).then((answer) => json(200, answer));
    }
    if (route.endsWith("/remembered") && remembered !== undefined) {
      return Promise.resolve(
        remembered(new URL(request.url).searchParams),
      ).then((answer) => json(200, answer));
    }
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
 * A destination whose capability's `directory` can be browsed. The field is
 * marked as no path, so this draws the schema-driven browser; a field marked
 * as one draws the typed line, exercised in `PathLine.test.ts`.
 */
export function servingBrowsable(
  answerAt: (scope: string | undefined) => Record<string, unknown>,
  offered: Record<string, unknown> = CREATE_ASKABLE,
) {
  return serving({
    destinations: [aDestination({ kind: "kanban" })],
    description: describes(offered),
    candidates: (asked) => answerAt(asked.get("scope") ?? undefined),
  });
}

/** A filesystem vault holding these at its root, so the line has something to forecast against. */
export function servingVault(entries: readonly Record<string, unknown>[]) {
  return serving({
    description: describes(CREATE_OR_APPEND),
    candidates: (asked) =>
      asked.get("scope") === null ? answered(entries) : answered([]),
  });
}

/** A capture with words in it, which is what a subject and a copy are read from. */
export function aCapture(overrides: Record<string, unknown> = {}) {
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

export function draw(item = aCapture()) {
  return render(Process, { props: { item } });
}

/** A button, or one part of a segmented choice. */
export const choose = async (name: string | RegExp) =>
  fireEvent.click(
    await waitFor(
      () =>
        screen.queryByRole("radio", { name }) ??
        screen.getByRole("button", { name }),
    ),
  );

/** That the destination was taken and described: its one capability's fields are drawn. */
export const described = async () => screen.findByLabelText("directory");

/**
 * Routing keeps the surface: the decision is cleared for a second place, and
 * `next →` is what moves on.
 */
export const stayed = async () => {
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
  });
  expect(left()).toBeUndefined();
  expect(
    await screen.findByRole("button", { name: "Route it somewhere else too" }),
  ).toBeDefined();
};

/** On a phone, on through the steps to the one that holds Route. */
export async function toCheck(): Promise<void> {
  if (window.innerWidth >= 900) return;
  for (let step = 0; step < 8; step += 1) {
    if (screen.queryByRole("button", { name: "Route" }) !== null) return;
    const next = await screen.findByRole("button", { name: "Next" });
    await vi.waitFor(() => expect(held(next)).toBe(false));
    await fireEvent.click(next);
  }
}

/** A main action that cannot be taken yet stays in its place, dashed, rather than disabled. */
export const held = (button: HTMLElement) =>
  (button as HTMLButtonElement).disabled ||
  button.getAttribute("aria-disabled") === "true";

export const commit = async () => {
  await toCheck();
  const button = (await screen.findByRole("button", {
    name: "Route",
  })) as HTMLButtonElement;
  await vi.waitFor(() => {
    expect(held(button)).toBe(false);
  });
  return fireEvent.click(button);
};

export const RESEARCH = {
  id: "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a80",
  name: "research",
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research/{{captured_at}}" },
  folder: "create",
  triggerTag: "route/research",
};

/** What a taken `research` resolves to. */
export const RESOLVED = {
  destination: VAULT,
  capability: "create",
  arguments: { directory: "research/2026-09-04" },
};

/** A pool offering `research`, and answering the resolve taking it asks for. */
export const RESEARCHING = { templates: [RESEARCH], resolved: RESOLVED };

/** A destination whose route answers whatever the delivery did. */
export function routing(
  record: Record<string, unknown>,
  queued: readonly Record<string, unknown>[] = [],
) {
  return pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/destinations") {
      return json(200, { values: [aDestination()] });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(APPEND));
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

export function drawAbout(content: Record<string, unknown>) {
  render(Process, {
    props: {
      item: aCapture({
        payload: { type: "text", content, metadata: {}, assets: [] },
      }),
    },
  });
}

export const routed = async (transport: ReturnType<typeof pool>) => {
  const sent = sentTo(transport).find(
    (request) => routeOf(request) === "POST /v1/items/one/route",
  );
  return (await sent?.clone().json()) as {
    capability: string;
    arguments: Record<string, unknown>;
  };
};

export const aTarget = {
  kind: "destination",
  destination: VAULT,
  capability: "append",
  arguments: {},
};

/** A pool that answers everything at once except the one route held open. */
export function holding(held: string) {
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
      return json(200, describes(CREATE));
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

export const section = (name: string) =>
  document.querySelector<HTMLElement>(`[data-step="${name}"]`)!;

/** As the file kinds declare it: a folder and nothing a note is shaped by. */
export const PLACE_ASSETS = capability(
  "place-assets",
  {
    directory: {
      ...ASKABLE,
      title: "Folder",
      "x-notemap-path": "folders",
    },
    folder: FOLDER_MODE,
  },
  { additionalProperties: false, "x-notemap-carries": "assets" },
);

/** The markdown kinds' `create`, split into folders and a leaf, with its folder mode. */
export const CREATE_SPLIT = capability(
  "create",
  {
    directory: { ...ASKABLE, "x-notemap-path": "folders" },
    filename: { ...TEXT, "x-notemap-path": "leaf" },
    folder: FOLDER_MODE,
  },
  { additionalProperties: false },
);

/** A capture carrying a PDF, which is what "attachments only" is about. */
export function aPaper() {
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

/** The markdown kinds' line as they now declare it: a heading browsed given the note, and a shape. */
export const CREATE_OR_APPEND_HEADED = capability("create-or-append", {
  path: {
    ...ASKABLE,
    title: "place",
    "x-notemap-path": true,
  },
  heading: {
    ...ASKABLE,
    title: "under",
    "x-notemap-candidates-given": ["path"],
  },
  at: { type: "string", title: "at", enum: ["first", "last"], default: "last" },
  conversion: {
    type: "string",
    title: "as",
    enum: ["block", "list-item", "task"],
    default: "block",
  },
  frontmatter: {
    ...ENUM,
    default: "none",
    "x-notemap-inherits": true,
    "x-notemap-when": [{ field: "conversion", is: ["block"] }],
  },
});

/** A vault holding `todo.md`, whose headings are what `headings` answers given the note. */
export function servingHeadings(
  headings: (path: string) => Record<string, unknown> = (path) =>
    answered(
      path === "todo.md" ? [{ label: "## Templates", value: "Templates" }] : [],
    ),
  remembered?: Served["remembered"],
) {
  return serving({
    description: describes(CREATE_OR_APPEND_HEADED),
    candidates: (asked) =>
      asked.get("field") === "heading"
        ? headings(asked.get("given[path]") ?? "")
        : answered([{ label: "todo.md", value: "todo.md" }]),
    ...(remembered === undefined ? {} : { remembered }),
  });
}

/** The steps shown on a phone, in order: the one on screen is the one not hidden. */
export const onScreen = () =>
  [...document.querySelectorAll("[data-step]")]
    .filter((one) => !one.classList.contains("hidden"))
    .map((one) => one.getAttribute("data-step"));

/** A vault offering a note, a note split into folders and a leaf, and its carrier. */
export const CARRIER = {
  description: describes(CREATE_OR_APPEND, CREATE_SPLIT, PLACE_ASSETS),
  candidates: () => answered([]),
};
