/** The route page's form in the box a wide window opens over the list. */
import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { beforeEach, expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { asked, client, pool } from "$testing/pool";
import { online, viewport } from "$testing/dom";
import { went } from "$components/process/app.fixture";
import {
  asks,
  caret,
  locked,
  marked,
  marks,
  offers,
  opened,
  press,
  stands,
  type,
} from "$components/process/form/form.fixture";
import {
  aCapture,
  answered,
  ASKABLE,
  capability,
  describes,
  RESEARCH,
  routed,
  serving,
  VAULT,
} from "$components/process/process.fixture";
import { taken } from "$components/process/route.svelte";
import {
  answer,
  held as guarded,
  opened as openEdit,
  question,
} from "$lib/frame/leaving.svelte";
import { firings } from "$lib/routing/firings.svelte";
import { quick } from "$lib/routing/quicking.svelte";
import Framed from "./Quick.fixture.svelte";

vi.mock("$app/navigation", () => import("$components/process/app.fixture"));
vi.mock("$app/paths", () => import("$components/process/app.fixture"));
vi.mock("$app/state", () => import("$components/process/app.fixture"));

beforeEach(() => {
  quick.close();
  taken("");
  went.guard = guarded;
});

const NOTES = capability("create-or-append", {
  path: { ...ASKABLE, title: "place", "x-notemap-path": true },
});

const TODO = {
  ...RESEARCH,
  name: "todo",
  capability: "create-or-append",
  arguments: { path: "todo.md" },
  asked: { path: { label: "note" } },
};

async function open(more: Parameters<typeof serving>[0] = {}) {
  const transport = serving({
    description: describes(NOTES),
    candidates: (wanted) =>
      answered(
        wanted.get("scope") === null
          ? [{ label: "projects", scope: "projects" }]
          : [],
      ),
    ...more,
  });
  client.held("one");
  await hold();
  quick.open("one");
  render(Framed);
  return transport;
}

/** The item as a list that drew it left it with the client. */
async function hold(): Promise<void> {
  const answers = client.item("one");
  await answers.catch(() => undefined);
}

const sent = () => asked().filter((one) => one === "POST /v1/items/one/route");

test("opens with the caret in the first question", async () => {
  await open();
  await asks("where");
  expect(caret()).toBe(true);
  expect(screen.getByRole("dialog", { name: "route" }).dataset["sheet"]).toBe(
    "form",
  );
});

test("a new note in a folder by keys alone, and the box goes", async () => {
  const transport = await open();
  await offers("Vault");
  await press("Enter");
  await asks("place");
  await offers("projects/");
  await press("Enter");
  await marks("projects/a-note.md");
  await press("Enter", { mod: true });

  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    destination: VAULT,
    arguments: { path: "projects/" },
  });
  await vi.waitFor(() => expect(quick.item).toBeUndefined());
  expect(screen.queryByText("Leave without routing?")).toBeNull();
});

test("mod+⏎ stops at a folder that is not there, and a second makes it", async () => {
  const transport = await open({
    description: describes(
      capability("create-or-append", {
        path: { ...ASKABLE, title: "place", "x-notemap-path": true },
        folder: {
          type: "string",
          enum: ["create", "require"],
          default: "create",
        },
      }),
    ),
  });
  await offers("Vault");
  await press("Enter");
  await asks("place");
  await offers("projects/");
  await type("porjects/list");
  await marks("porjects/list.md");
  await press("Enter", { mod: true });
  await asks("new folder");
  expect(sent()).toHaveLength(0);
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toEqual({
    path: "porjects/list.md",
    folder: "create",
  });
});

test("a template by keys alone, its question answered", async () => {
  const transport = await open({
    templates: [TODO],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path: "todo.md" },
    },
  });
  await offers("todo");
  await type("tod");
  await marks("todo");
  await press("Enter");
  await asks("note");
  await type("projects/list.md");
  await marks("projects/list.md");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toEqual({
    template: TODO.id,
    arguments: { path: "projects/list.md" },
  });
});

const behind = () => document.documentElement.hasAttribute("data-behind");

test("esc goes from the line to the keys, then closes with nothing begun", async () => {
  await open();
  await asks("where");
  await press("Escape");
  expect(quick.item).toBe("one");
  await press("Escape");
  expect(quick.item).toBeUndefined();
});

test.each([
  ["esc", async () => (await press("Escape"), await press("Escape"))],
  ["×", () => fireEvent.click(screen.getByRole("button", { name: "Close" }))],
])("%s with a route begun asks first", async (_, leave) => {
  await open();
  await offers("Vault");
  await press("Enter");
  await asks("place");
  await offers("projects/");
  await leave();
  await screen.findByText("Leave without routing?");
  expect(quick.item).toBe("one");

  // A browser hands no focus back from this question.
  (document.activeElement as HTMLElement).blur();
  await fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  await vi.waitFor(() =>
    expect(screen.queryByText("Leave without routing?")).toBeNull(),
  );
  // The box still holds the page with the question over it gone.
  expect(behind()).toBe(true);
  expect(locked()).toContain("where: Vault");
  await stands("path");
  await fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
  await vi.waitFor(() => expect(quick.item).toBeUndefined());
  await vi.waitFor(() => expect(behind()).toBe(false));
});

test("o opens it as a page with what is answered, asking nothing", async () => {
  await open();
  await offers("Vault");
  await press("Enter");
  await asks("place");
  await offers("projects/");
  await press("ArrowUp");
  await marks("a-note.md");
  await press("Enter");
  await stands("send");
  await press("o");

  expect(went.to).toEqual(["/items/one/process"]);
  await vi.waitFor(() => expect(quick.item).toBeUndefined());
  expect(screen.queryByText("Leave without routing?")).toBeNull();
  const carried = taken("one");
  expect(carried?.held).toMatchObject({ chosen: VAULT, args: { path: "" } });
  expect(carried?.stood.at).toBe("send");
  went.to = [];
});

test("t opens the line a tag is added in", async () => {
  await open();
  await asks("where");
  await press("Escape");
  await press("t");
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));
});

test("out of reach is said, and nothing can be taken", async () => {
  await open();
  await offers("Vault");
  online(false);
  await screen.findByText(/The pool is out of reach/);
  await waitFor(() => expect(marked()).toBeUndefined());
  await press("Enter");
  expect(opened()).toBe("where");
  expect(asked().join()).not.toContain("/description");
});

test("a template that cannot apply says why, and the person picks again", async () => {
  await open({ templates: [TODO] });
  await offers("todo");
  await press("Enter");
  await asks("where");
  await waitFor(() =>
    expect(screen.getByRole("option", { name: /todo/ }).textContent).toContain(
      "Check again",
    ),
  );
  expect(marked()).toBe("todo");
  await press("ArrowDown");
  expect(marked()).toBe("Vault");
});

test("o while the route is being sent takes nothing to the page", async () => {
  await open();
  await offers("Vault");
  await press("Enter");
  await asks("place");
  await offers("projects/");
  await press("ArrowUp");
  await press("Enter");
  await stands("send");
  await Promise.all([
    fireEvent.click(screen.getByRole("button", { name: "Route" })),
    fireEvent.keyDown(document.body, { key: "o" }),
  ]);
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  await vi.waitFor(() => expect(quick.item).toBeUndefined());
  expect(went.to).toEqual([]);
  expect(taken("one")).toBeUndefined();
});

test("a route the pool turns down is said, and the box stays", async () => {
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/items/one") return json(200, aCapture());
    if (route === "GET /v1/destinations") {
      return json(200, {
        values: [
          { id: VAULT, name: "Vault", kind: "filesystem", settings: {} },
        ],
      });
    }
    if (route.endsWith("/description")) {
      return json(200, describes(capability("append")));
    }
    if (route === "POST /v1/items/one/route") {
      return json(400, { error: { code: "arguments-invalid" } });
    }
    return json(200, { values: [] });
  });
  await hold();
  quick.open("one");
  render(Framed);
  await offers("Vault");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  await screen.findByText(/that destination needs different arguments/);
  expect(quick.item).toBe("one");
  expect(firings.open).toEqual([]);
});

test("a phone gets the sheet of templates", async () => {
  viewport(390);
  await open({ templates: [RESEARCH] });
  await client.destinations.load();
  await client.templates.load();
  await screen.findByRole("button", { name: /research/ });
  expect(document.querySelector("[data-form]")).toBeNull();
});

test("o over an edit with changes asks about it with the box still open", async () => {
  await open();
  await offers("Vault");
  const edit = {
    about: "another capture",
    changed: () => true,
    save: () => Promise.resolve(true),
    revert: () => undefined,
    resume: () => undefined,
  };
  const close = openEdit(edit);
  await press("Enter");
  await asks("place");
  await press("Escape");
  await press("o");
  expect(question.about).toBe(edit);
  expect(quick.item).toBe("one");
  await answer("stay");
  expect(went.to).toEqual([]);
  expect(quick.item).toBe("one");

  await press("o");
  await answer("revert");
  expect(went.to).toEqual(["/items/one/process"]);
  await vi.waitFor(() => expect(quick.item).toBeUndefined());
  went.to = [];
  close();
});
