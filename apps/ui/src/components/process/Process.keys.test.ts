/** The route page's form when wide, gone through by keys. */
import { fireEvent, screen, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test, vi } from "vitest";

import type { Action } from "@notemap/client";
import { json } from "@notemap/client/testing";

import { noticeOf } from "$lib/log/action-log";
import { notices } from "$lib/status/notices.svelte";
import { asked, client } from "$testing/pool";
import { went } from "./app.fixture";
import { carry } from "./route.svelte";
import {
  asks,
  caret,
  locked,
  marked,
  marks,
  offers,
  opened,
  press,
  rows,
  stands,
  type,
} from "./form/form.fixture";
import {
  aCapture,
  aDestination,
  answered,
  aPaper,
  aTarget,
  ASKABLE,
  capability,
  CARRIER,
  CREATE_OR_APPEND_HEADED,
  describes,
  draw,
  holding,
  left,
  RESEARCH,
  RESEARCHING,
  routed,
  routing,
  serving,
  VAULT,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** A vault with a folder in a folder, a note at the top, and headings in the notes. */
const TREE: Record<string, readonly Record<string, unknown>[]> = {
  "": [
    { label: "projects", scope: "projects" },
    { label: "todo.md", value: "todo.md" },
  ],
  projects: [
    { label: "notemap", scope: "projects/notemap" },
    { label: "shell.md", value: "projects/shell.md" },
  ],
  "projects/notemap": [{ label: "keys.md", value: "projects/notemap/keys.md" }],
};
const HEADINGS: Record<string, readonly string[]> = {
  "todo.md": ["Next", "Soon"],
  "projects/shell.md": ["Open"],
};

const PLAIN = capability("create-or-append", {
  path: { ...ASKABLE, title: "place", "x-notemap-path": true },
  heading: {
    ...ASKABLE,
    title: "under",
    "x-notemap-candidates-given": ["path"],
  },
  at: { type: "string", enum: ["first", "last"], default: "last" },
  folder: { type: "string", enum: ["create", "require"], default: "create" },
});

function vault(more: Parameters<typeof serving>[0] = {}) {
  return serving({
    description: describes(PLAIN),
    candidates: (wanted) =>
      wanted.get("field") === "heading"
        ? answered(
            (HEADINGS[wanted.get("given[path]") ?? ""] ?? []).map((one) => ({
              label: `## ${one}`,
              value: one,
            })),
          )
        : answered(TREE[wanted.get("scope") ?? ""] ?? []),
    ...more,
  });
}

/** The answers of a form that has been sent, as `locked` reads one that has not. */
const stood = () =>
  [...document.querySelectorAll("[data-answer]")].map((one) =>
    [...one.querySelectorAll("span")]
      .map((part) => part.textContent.trim())
      .join(": "),
  );

const sent = () => asked().filter((one) => one === "POST /v1/items/one/route");

/** The destination taken, from the line. */
async function toThe(destination = "Vault"): Promise<void> {
  await asks("where");
  await offers(destination);
  await type(destination.slice(0, 3));
  await marks(destination);
  await press("Enter");
}

test("the caret is in the first question as the page opens", async () => {
  vault();
  draw();
  await asks("where");
  expect(caret()).toBe(true);
});

test("a new note in a folder, by keys alone", async () => {
  const transport = vault();
  draw();
  await toThe();

  await asks("place");
  await offers("projects/");
  await press("Enter");
  await marks("projects/a-note.md");
  await press("Enter");

  await stands("send");
  expect(locked()).toEqual([
    "where: Vault",
    "place: projects/a-note.md",
    "words: as captured",
  ]);
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    capability: "create-or-append",
    arguments: { path: "projects/" },
  });
});

test("an append under a heading placed first, by keys alone", async () => {
  const transport = vault();
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  await type("tod");
  await marks("todo.md");
  await press("Enter");

  await asks("under");
  await offers("Next");
  expect(rows()).toEqual(["the whole note", "Next", "Soon"]);
  await press("ArrowDown");
  await press("Tab");

  await stands("send");
  await press("h");
  await asks("lands");
  expect(marked()).toBe("Last");
  await press("k");
  expect(marked()).toBe("First");
  await press("Enter");

  await stands("send");
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toEqual({
    path: "todo.md",
    heading: "Next",
    at: "first",
    folder: "create",
  });
});

test("an are.na channel, by keys alone", async () => {
  const transport = serving({
    destinations: [aDestination({ name: "Are.na", kind: "arena" })],
    description: describes(
      capability(
        "connect",
        {
          channel: {
            ...ASKABLE,
            title: "channel",
            "x-notemap-offered-only": true,
          },
        },
        { required: ["channel"] },
      ),
    ),
    candidates: () =>
      answered([
        { label: "Material", value: "material-1" },
        { label: "Matchboxes", value: "matchboxes" },
      ]),
  });
  draw();
  await toThe("Are.na");
  await asks("channel");
  await offers("Matchboxes");
  await type("box");
  await marks("Matchboxes");
  await press("Enter");
  await stands("send");
  expect(locked()).toContain("channel: Matchboxes");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toEqual({
    channel: "matchboxes",
  });
});

test("attachments only, by keys alone", async () => {
  const transport = serving({
    ...CARRIER,
    candidates: (wanted) => answered(TREE[wanted.get("scope") ?? ""] ?? []),
  });
  draw(aPaper());
  await toThe();
  await asks("place");
  await offers("projects/");
  await press("Enter");
  await marks("projects/a-note.md");
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("output");
  expect(marked()).toBe("Everything");
  await press("j");
  expect(marked()).toBe("Attachments only");
  await press("Enter");
  // The folder the note was going to stands.
  await stands("send");
  expect(locked()).toContain("folder: projects");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    capability: "place-assets",
    arguments: { directory: "projects" },
  });
});

test("a template asks only its question, and says where it files", async () => {
  const TODO = {
    ...RESEARCH,
    name: "todo",
    capability: "create-or-append",
    arguments: { path: "todo.md" },
    asked: { heading: { label: "list" } },
  };
  const transport = vault({
    templates: [TODO],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path: "todo.md" },
    },
  });
  draw();
  await toThe("todo");
  await asks("list");
  expect(locked()).toContain("place: todo.md");
  await offers("Soon");
  expect(rows()).toEqual(["Next", "Soon"]);
  await type("soon");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toEqual({
    template: TODO.id,
    arguments: { heading: "Soon" },
  });
});

test.each([
  ["a heading it filled in", "heading", { heading: "Soon" }, "Soon", "Soon"],
  ["a choice it filled in", "at", { at: "first" }, "first", "first"],
  ["a choice it left to its default", "at", {}, "last", "last"],
  [
    "a place it filled in",
    "path",
    { path: "projects/" },
    "projects/a-note.md",
    "projects/",
  ],
])(
  "a template asks %s, and ⏎ alone takes it",
  async (_, field, filled, stood, given) => {
    const TODO = {
      ...RESEARCH,
      name: "todo",
      capability: "create-or-append",
      arguments: { path: "todo.md", ...filled },
      asked: { [field]: { label: "which" } },
    };
    const transport = vault({
      templates: [TODO],
      resolved: {
        destination: VAULT,
        capability: "create-or-append",
        arguments: TODO.arguments,
      },
    });
    draw();
    await toThe("todo");
    await asks("which");
    await marks(stood);
    await press("Enter");
    await stands("send");
    await press("Enter");
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    expect(await routed(transport)).toEqual({
      template: TODO.id,
      arguments: { [field]: given },
    });
  },
);

test("a place a template set opens to be changed, and the route is then the person's own", async () => {
  const transport = vault({
    templates: [{ ...RESEARCH, capability: "create-or-append" }],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path: "todo.md" },
    },
  });
  draw();
  await toThe("research");
  await stands("send");
  await fireEvent.click(screen.getByRole("button", { name: /^place/ }));
  await asks("place");
  await type("projects/shell.md");
  await marks("projects/shell.md");
  await press("Enter");
  await asks("under");
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    destination: VAULT,
    arguments: { path: "projects/shell.md" },
  });
});

test("a folder that is not there asks what to do about it", async () => {
  const transport = vault();
  draw();
  await toThe();
  await asks("place");
  await type("ideas/bikes");
  await marks("ideas/bikes.md");
  await press("Enter");
  await asks("new folder");
  expect(rows()).toEqual(["Make it", "Must exist"]);
  expect(marked()).toBe("Make it");
  await press("Enter");
  await stands("send");
  expect(locked()).toContain("new folder: Make it");
  await press("h");
  await asks("new folder");
  await press("j");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toMatchObject({
    path: "ideas/bikes.md",
    folder: "require",
  });
});

test.each([
  ["mod+⏎", () => press("Enter", { mod: true })],
  [
    "Route",
    () => fireEvent.click(screen.getByRole("button", { name: "Route" })),
  ],
])(
  "%s stops at a folder that is not there, and again at the next one",
  async (_, route) => {
    const transport = vault();
    draw();
    await toThe();
    await asks("place");
    await type("ideas/bikes");
    await marks("ideas/bikes.md");
    await route();
    await asks("new folder");
    expect(marked()).toBe("Make it");
    await press("j");
    await press("Enter");
    await stands("send");

    // Another name in the folder is still in the folder answered for.
    const place = () => screen.getByRole("button", { name: /^place/ });
    await fireEvent.click(place());
    await asks("place");
    await type("ideas/trains");
    await marks("ideas/trains.md");
    await press("Enter");
    await stands("send");
    expect(locked()).toContain("new folder: Must exist");

    await fireEvent.click(place());
    await asks("place");
    await type("idaes/bikes");
    await marks("idaes/bikes.md");
    await route();
    await asks("new folder");
    expect(marked()).toBe("Make it");
    expect(sent()).toHaveLength(0);

    await route();
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    expect((await routed(transport)).arguments).toMatchObject({
      path: "idaes/bikes.md",
      folder: "create",
    });
  },
);

test("left without an answer, a folder that is not there keeps Route waiting", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await type("ideas/bikes");
  await marks("ideas/bikes.md");
  await press("Enter");
  await asks("new folder");
  await press("Escape");
  expect(locked()).toContain("new folder: not answered");
  await press("Enter", { mod: true });
  await asks("new folder");
  expect(sent()).toHaveLength(0);
});

test("a folder for the attachments alone is asked about as a note's is", async () => {
  const transport = serving({
    ...CARRIER,
    candidates: (wanted) => answered(TREE[wanted.get("scope") ?? ""] ?? []),
  });
  draw(aPaper());
  await toThe();
  await asks("place");
  await type("projects/");
  await marks("projects/a-note.md");
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("output");
  await press("j");
  await press("Enter");
  await stands("send");
  expect(locked().join()).not.toContain("new folder");

  await fireEvent.click(screen.getByRole("button", { name: /^folder/ }));
  await asks("folder");
  await type("ideas");
  await marks("ideas/");
  await press("Enter", { mod: true });
  await asks("new folder");
  expect(sent()).toHaveLength(0);
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toEqual({
    directory: "ideas/",
    folder: "create",
  });
});

test("an answer goes on by the pointer as by a key, and the keys carry on", async () => {
  vault();
  draw();
  await offers("Vault");
  await fireEvent.click(screen.getByRole("option", { name: /Vault/ }));
  await asks("place");
  expect(caret()).toBe(true);
  await offers("todo.md");
  await fireEvent.click(screen.getByRole("option", { name: /todo\.md/ }));
  await asks("under");
  await press("Escape");
  await press("Enter");
  await stands("send");
});

test("esc leaves the line for the keys, and then the page", async () => {
  vault();
  draw();
  await asks("where");
  await press("Escape");
  expect(opened()).toBe("where");
  expect(caret()).toBe(false);
  expect(left()).toBeUndefined();
  await press("/");
  expect(caret()).toBe(true);
  await press("Escape");
  await press("Escape");
  await vi.waitFor(() => expect(left()).toBe("/"));
});

test("esc on an open choice leaves it as it was, and keeps the page", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await type("todo.md");
  await marks("todo.md");
  await press("Enter");
  await asks("under");
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("lands");
  await press("k");
  await press("Escape");
  expect(opened()).toBeUndefined();
  expect(locked()).toContain("lands: Last");
  expect(left()).toBeUndefined();
  await stands("at");
  await press("j");
  await stands("tags");
});

test("h and l go up and into folders, landing on the folder left", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("projects/");
  await press("Escape");
  await press("l");
  await offers("projects/notemap/");
  await press("j");
  expect(marked()).toBe("projects/notemap/");
  await press("ArrowRight");
  await offers("projects/notemap/keys.md");
  await press("h");
  await marks("projects/notemap/");
  await press("Backspace");
  await marks("projects/");
  await press("ArrowLeft");
  await asks("where");
  expect(marked()).toBe("Vault");
  await press("h");
  expect(opened()).toBe("where");
});

test("backspace in a line goes up from a folder, and from an empty one to the question before", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await type("projects/");
  await offers("projects/shell.md");
  await press("Backspace");
  await offers("todo.md");
  // Held down to clear the line, it stops at the empty one.
  await press("Backspace", { repeat: true });
  expect(opened()).toBe("place");
  await press("Backspace");
  await asks("where");
  expect(caret()).toBe(true);
});

test("⇧⇥ opens the question before, and an answer left alone stays", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await press("Tab", { shift: true });
  await asks("where");
  await marks("Vault");
  await press("Enter");
  await asks("place");
  expect(locked()).toContain("where: Vault");
});

test("another note asks for its heading again, and keeps the rest", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await type("todo.md");
  await marks("todo.md");
  await press("Enter");
  await asks("under");
  await offers("Next");
  await press("ArrowDown");
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("lands");
  await press("k");
  await press("Enter");
  await stands("send");

  await fireEvent.click(screen.getByRole("button", { name: /^place/ }));
  await asks("place");
  await type("projects/shell.md");
  await marks("projects/shell.md");
  await press("Enter");
  await asks("under");
  await offers("Open");
  expect(marked()).toBe("the whole note");
  await press("Enter");
  await stands("send");
  expect(locked()).toContain("lands: First");
});

test("routing with something unanswered opens it", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await press("Escape");
  await press("k");
  await press("k");
  await stands("where");
  await press("Enter", { mod: true });
  await asks("place");
  expect(sent()).toHaveLength(0);
  await fireEvent.click(screen.getByRole("button", { name: "Route" }));
  expect(opened()).toBe("place");
});

test("routing from an open choice takes the option stood on", async () => {
  const transport = vault();
  draw();
  await toThe();
  await asks("place");
  await type("todo.md");
  await marks("todo.md");
  await press("Enter");
  await asks("under");
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("lands");
  await press("k");
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect((await routed(transport)).arguments).toMatchObject({ at: "first" });
});

test("a destination that refuses is said, passed over, and asked for again", async () => {
  serving({
    description: { kind: "unavailable", detail: "the drive is not mounted" },
  });
  draw();
  await toThe();
  await waitFor(() =>
    expect(screen.getByRole("option", { name: /Vault/ })).toHaveProperty(
      "ariaDisabled",
    ),
  );
  await screen.findByText(/the drive is not mounted/);
  expect(opened()).toBe("where");
  expect(marked()).toBeUndefined();
});

test("does not take a person back who has gone elsewhere meanwhile", async () => {
  vault();
  draw();
  await toThe();
  await press("j");
  await stands("tags");
  await vi.waitFor(() => expect(locked()).toContain("place: not answered"));
  await stands("tags");
});

test("the tags, the words and the preview are walked to", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  await press("ArrowUp");
  await marks("a-note.md");
  await press("Enter");
  await screen.findByText("What will be written");
  await stands("send");
  await press("k");
  await stands("preview");
  await press("k");
  await stands("words");
  await press("Enter");
  const words = await screen.findByRole("textbox", { name: "words" });
  await waitFor(() => expect(document.activeElement).toBe(words));
  await type("other words");
  await press("Escape");
  await stands("words");
  expect(locked()).toContain("words: changed for this route");
  await press("k");
  await stands("tags");
  await press("Enter");
  expect(screen.getByRole("combobox", { name: "Add a tag" })).toBeDefined();
});

test("shows what will be written only once nothing is unanswered", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await new Promise((done) => setTimeout(done, 500));
  expect(asked()).not.toContain("POST /v1/items/one/route/preview");
  expect(screen.queryByText("What will be written")).toBeNull();
});

test("how it is written stands on its defaults, passed on the way down and gone back to", async () => {
  const transport = vault({ description: describes(CREATE_OR_APPEND_HEADED) });
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  await press("ArrowUp");
  await marks("a-note.md");
  await press("Enter");
  await stands("send");
  expect(locked()).toEqual(
    expect.arrayContaining(["shape: raw", "frontmatter: none"]),
  );
  await press("h");
  await asks("frontmatter");
  expect(marked()).toBe("none");
  await press("Backspace");
  await asks("shape");
  expect(marked()).toBe("raw");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  // Left alone, an inherited one stays the destination's to say.
  expect((await routed(transport)).arguments).not.toHaveProperty("frontmatter");
});

test("what follows a route is reached by its keys", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  await press("ArrowUp");
  await press("Enter");
  await stands("send");
  const before = locked();
  await press("Enter");
  await screen.findByRole("button", { name: "Route it somewhere else too" });
  expect(stood()).toEqual(before);
  await press("r");
  await asks("where");
  expect(caret()).toBe(true);
});

test("leaving with a route begun asks first", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await press("Escape");
  await press("Escape");
  expect(await screen.findByText("Leave without routing?")).toBeDefined();
  expect(left()).toBeUndefined();
});

test("a template taken by its tag goes through the same form", async () => {
  serving({ ...RESEARCHING });
  draw(aCapture());
  await asks("where");
  await client.templates.load();
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const add = screen.getByRole("combobox", { name: "Add a tag" });
  await fireEvent.input(add, { target: { value: "route/research" } });
  await fireEvent.keyDown(add, { key: "Enter" });
  await waitFor(() => expect(locked()).toContain("where: research"));
  await stands("send");
  expect(went.to).toEqual([]);
});

/** The head draws the words this delivery carries; the form's words open them. */
const head = () => screen.getByText(/a note/, { selector: "section div" });

test("the words are changed from the form, drawn in the head, and sent", async () => {
  const transport = vault();
  draw();
  await asks("where");
  expect(head().textContent.trim()).toBe("a note");
  await press("Escape");
  await press("e");
  const words = await screen.findByRole("textbox", { name: "words" });
  await waitFor(() => expect(document.activeElement).toBe(words));
  await type("a note, tidied");
  await fireEvent.click(
    screen.getByRole("button", { name: "Use these words" }),
  );
  expect(head().textContent.trim()).toBe("a note, tidied");

  await fireEvent.click(screen.getByRole("button", { name: /^where/ }));
  await toThe();
  await asks("place");
  await offers("todo.md");
  await press("ArrowUp");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    content: { text: "a note, tidied" },
  });
});

test("restoring the capture's words draws them again", async () => {
  vault();
  draw();
  await fireEvent.click(await screen.findByRole("button", { name: /^words/ }));
  await fireEvent.input(await screen.findByRole("textbox", { name: "words" }), {
    target: { value: "a note, tidied" },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Restore" }));
  expect(head().textContent.trim()).toBe("a note");
  expect(locked()).toContain("words: as captured");
});

test("staying on a route begun puts the focus back where it was", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("projects/");
  await press("Escape");
  // A browser hands no focus back from this question.
  (document.activeElement as HTMLElement).blur();
  await press("Escape");
  await fireEvent.click(await screen.findByRole("button", { name: "Stay" }));
  await stands("path");
});

test("how it is written waits for where it goes", async () => {
  vault({
    description: describes(
      capability("create-or-append", {
        path: { ...ASKABLE, title: "place", "x-notemap-path": true },
        shape: { type: "string", enum: ["raw", "bullet"] },
      }),
    ),
  });
  draw();
  await toThe();
  await asks("place");
  expect(locked()).toEqual(["where: Vault", "words: as captured"]);
  await type("todo.md");
  await marks("todo.md");
  await press("Enter");
  // It has no default, so it is asked.
  await asks("shape");
});

test.each([
  ["mod+⏎", () => press("Enter", { mod: true })],
  [
    "Route",
    () => fireEvent.click(screen.getByRole("button", { name: "Route" })),
  ],
])("%s on a folder goes into it, and routes nothing", async (_, route) => {
  vault();
  draw();
  await toThe();
  await asks("place");
  await marks("projects/");
  await route();
  await marks("projects/a-note.md");
  expect(caret()).toBe(true);
  await press("Escape");
  await press("j");
  expect(marked()).toBe("projects/notemap/");
  await route();
  await marks("projects/notemap/a-note.md");
  expect(sent()).toHaveLength(0);
});

test("a list that cannot be had says why, and not that nothing is there", async () => {
  serving({
    description: describes(
      capability(
        "connect",
        { channel: { ...ASKABLE, title: "channel" } },
        { required: ["channel"] },
      ),
    ),
    candidates: () => ({ kind: "unreachable", detail: "the board is asleep" }),
  });
  draw();
  await toThe();
  await asks("channel");
  const listed = await screen.findByRole("listbox", { name: "channel" });
  await waitFor(() =>
    expect(listed.parentElement?.textContent).toMatch(/asleep/),
  );
  expect(screen.queryByText("Nothing here.")).toBeNull();
});

/** To `lands` on the note named, its heading answered by `heading`. */
async function under(note: string, heading: () => Promise<void>) {
  await toThe();
  await asks("place");
  await type(note);
  await marks(note);
  await press("Enter");
  await asks("under");
  await offers("Next");
  await heading();
  await press("Enter");
  await stands("send");
  await press("h");
  await asks("lands");
}

test.each([
  ["listed", "Next", () => press("ArrowDown")],
  ["typed", "Brand new", () => type("Brand new")],
])(
  "going back to a %s heading stands on it, and ⏎ keeps it",
  async (_, name, heading) => {
    vault();
    draw();
    await under("todo.md", heading);
    await press("h");
    await asks("under");
    expect(marked()).toBe(name);
    await offers("Soon");
    await marks(name);
    await press("Enter");
    await stands("send");
    expect(locked()).toContain(`under: ${name}`);
  },
);

/** A press as a browser makes it: the focus first, and the click only at its end. */
async function pointer(target: HTMLElement): Promise<string | undefined> {
  await fireEvent.pointerDown(target);
  target.focus();
  await tick();
  const during = opened();
  await fireEvent.mouseUp(target);
  await fireEvent.click(target);
  return during;
}

test("a pointer press under an open question moves nothing until it is over", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  const words = screen.getByRole("button", { name: /^words/ });
  expect(await pointer(words)).toBe("place");
  await screen.findByRole("textbox", { name: "words" });
});

test("the focus a pointer leaves on what it does not open is where a person stands", async () => {
  vault();
  draw();
  await toThe();
  await asks("place");
  const tags = screen.getByRole("group", { name: "tags" });
  await fireEvent.pointerDown(tags);
  tags.focus();
  await fireEvent.mouseUp(tags);
  await waitFor(() => expect(opened()).toBeUndefined());
  await stands("tags");
});

const ASKS_PLACE = {
  ...RESEARCH,
  name: "todo",
  capability: "create-or-append",
  arguments: { path: "inbox/" },
  asked: { path: { label: "note" } },
};

test("a template that asks for a place is answered at the top by the note's name", async () => {
  const transport = vault({
    templates: [ASKS_PLACE],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path: "inbox/" },
    },
  });
  draw();
  await toThe("todo");
  await asks("note");
  await type("");
  await marks("projects/");
  await press("ArrowUp");
  await marks("a-note.md");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toEqual({
    template: ASKS_PLACE.id,
    arguments: { path: "a-note.md" },
  });
});

/** A template asking for the place, taken, with what it resolves to beside the place. */
async function askedForPlace(
  args: Record<string, string>,
  asked: Record<string, { label: string }> = ASKS_PLACE.asked,
) {
  const transport = vault({
    templates: [{ ...ASKS_PLACE, asked }],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: args,
    },
  });
  draw();
  await toThe("todo");
  return transport;
}

const ROUTES: readonly [string, () => Promise<unknown>][] = [
  ["⏎", () => press("Enter")],
  ["mod+⏎", () => press("Enter", { mod: true })],
  [
    "Route",
    () => fireEvent.click(screen.getByRole("button", { name: "Route" })),
  ],
];

test.each(ROUTES)(
  "%s on a place typed for a template stops at a folder that is not there",
  async (_, route) => {
    const transport = await askedForPlace({ path: "projects/" });
    await asks("note");
    await type("porjects/list");
    await marks("porjects/list.md");
    await route();
    await asks("new folder");
    expect(marked()).toBe("Make it");
    expect(sent()).toHaveLength(0);
    await press("Enter", { mod: true });
    await vi.waitFor(() => expect(sent()).toHaveLength(1));
    // Made as the template says, so still the template's.
    expect(await routed(transport)).toEqual({
      template: ASKS_PLACE.id,
      arguments: { path: "porjects/list.md" },
    });
  },
);

test.each(ROUTES)(
  "%s on the place a template filled in stops at it too",
  async (_, route) => {
    await askedForPlace({ path: "inbox/" });
    await asks("note");
    await marks("inbox/a-note.md");
    await route();
    await asks("new folder");
    expect(sent()).toHaveLength(0);
  },
);

test("a template's folder said to have to be there makes the route the person's own", async () => {
  const transport = await askedForPlace({ path: "inbox/" });
  await asks("note");
  await marks("inbox/a-note.md");
  await press("Enter");
  await asks("new folder");
  await press("j");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    destination: VAULT,
    arguments: { path: "inbox/", folder: "require" },
  });
});

test("a template that says the folder must exist asks nothing of it", async () => {
  const transport = await askedForPlace({
    path: "projects/",
    folder: "require",
  });
  await asks("note");
  await type("porjects/list");
  await marks("porjects/list.md");
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toEqual({
    template: ASKS_PLACE.id,
    arguments: { path: "porjects/list.md" },
  });
});

test("a template whose place is fixed is not asked about its folder", async () => {
  const transport = await askedForPlace(
    { path: "inbox/", heading: "Next" },
    { heading: { label: "list" } },
  );
  await asks("list");
  await offers("Next");
  await press("Enter");
  await stands("send");
  expect(locked().join()).not.toContain("new folder");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({ template: ASKS_PLACE.id });
});

test("a template's place changed to a new note routes, though it asked for a heading", async () => {
  const transport = vault({
    templates: [
      {
        ...ASKS_PLACE,
        arguments: { path: "todo.md" },
        asked: { heading: { label: "under" } },
      },
    ],
    resolved: {
      destination: VAULT,
      capability: "create-or-append",
      arguments: { path: "todo.md" },
    },
  });
  draw();
  await toThe("todo");
  await asks("under");
  await fireEvent.click(screen.getByRole("button", { name: /^place/ }));
  await asks("place");
  await type("other.md");
  await marks("other.md");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  expect(await routed(transport)).toMatchObject({
    destination: VAULT,
    arguments: { path: "other.md" },
  });
});

test("⏎ on the tags opens the line one is added in, and takes none off", async () => {
  vault();
  const tagged = aCapture({
    tags: [{ name: "keepme", at: "2026-09-03T10:00:00.000Z", by: "user" }],
  });
  draw(tagged);
  await asks("where");
  await press("Escape");
  screen.getByRole("group", { name: "tags" }).focus();
  await stands("tags");
  await press("Enter");
  await screen.findByRole("combobox", { name: "Add a tag" });
  expect(asked().join()).not.toContain("untag");
});

test("t opens the line a tag is added in, and is a letter in a line", async () => {
  vault();
  draw();
  await asks("where");
  await press("t");
  expect(screen.queryByRole("combobox", { name: "Add a tag" })).toBeNull();
  expect(opened()).toBe("where");

  await press("Escape");
  await press("t");
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await waitFor(() => expect(document.activeElement).toBe(line));
  await stands("tags");
  await press("Escape");
  expect(screen.queryByRole("combobox", { name: "Add a tag" })).toBeNull();
  await press("k");
  await stands("where");
});

test("t opens the line a tag is added in once routed too", async () => {
  routing({
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: aTarget,
  });
  draw();
  await toThe();
  await stands("send");
  await press("Enter");
  await stands("state");
  await press("t");
  const line = await screen.findByRole("combobox", { name: "Add a tag" });
  await waitFor(() => expect(document.activeElement).toBe(line));
});

test("another action asks its questions again", async () => {
  const list = { ...ASKABLE, title: "list" };
  serving({
    description: describes(
      capability("bookmark", { list }),
      capability("note", { list }),
    ),
    candidates: () => answered([{ label: "Reading", value: "reading" }]),
  });
  draw();
  await toThe();
  await asks("action");
  await press("Enter");
  await asks("list");
  await offers("Reading");
  await press("ArrowDown");
  await press("Enter");
  await stands("send");
  await fireEvent.click(screen.getByRole("button", { name: /^action/ }));
  await asks("action");
  await press("j");
  await press("Enter");
  await asks("list");
});

test.each([
  ["left as it stood gives way to what the note last took", [], "First"],
  ["picked stands", ["k", "j"], "Last"],
])("last, %s", async (_, keys, lands) => {
  let answer = (): void => undefined;
  const late = new Promise<void>((done) => (answer = done));
  vault({
    remembered: async (wanted) => {
      if (wanted.get("field") !== "at") return { places: [] };
      await late;
      return {
        places: [
          { value: "first", uses: 1, lastAt: "2026-09-03T10:00:00.000Z" },
        ],
      };
    },
  });
  draw();
  await under("todo.md", () => press("ArrowDown"));
  await vi.waitFor(() => expect(asked().join()).toContain("/remembered"));
  await new Promise((done) => setTimeout(done, 400));
  for (const key of keys) await press(key);
  await press("Enter");
  await stands("send");
  expect(locked()).toContain("lands: Last");
  answer();
  await new Promise((done) => setTimeout(done, 50));
  expect(locked()).toContain(`lands: ${lands}`);
});

test("a route carried over from the box comes back from Cancel standing on Route", async () => {
  routing(
    {
      id: "u",
      item: "one",
      at: "2026-09-03T10:00:00.000Z",
      until: new Date(Date.now() + 60_000).toISOString(),
      state: "pending",
      target: aTarget,
    },
    [],
  );
  await client.item("one");
  const first = draw();
  await toThe();
  await stands("send");
  const words = screen.getByRole("button", { name: /^words/ });
  words.focus();
  carry({
    item: "one",
    held: {
      applied: undefined,
      resolved: undefined,
      chosen: VAULT,
      described: describes(capability("append")) as never,
      capability: "append",
      args: {},
      places: [],
      forecast: undefined,
      makes: false,
      folderAnswered: undefined,
      placing: true,
      firstOrLastGiven: false,
      before: undefined,
    },
    words: undefined,
    stood: { at: "words", met: ["where"] },
  });
  first.unmount();
  draw();
  await stands("words");
  await press("Enter", { mod: true });
  await fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
  await stands("send");
});

/** What the bar at the foot says, its buttons' words and all. */
const bar = () =>
  screen.getByRole("toolbar", { name: "Route" }).textContent.trim();

test("Route waits greyed, told to a reader, with nothing beside it saying why", async () => {
  vault();
  draw();
  const route = await screen.findByRole("button", { name: "Route" });
  expect(route.getAttribute("aria-disabled")).toBe("true");
  expect(route.title).toBe("Route (Ctrl+Enter)");
  expect(bar()).toBe("Route");
  await toThe();
  await asks("place");
  expect(route.getAttribute("aria-disabled")).toBe("true");
  expect(bar()).toBe("Route");
  await offers("todo.md");
  await press("ArrowUp");
  await press("Enter");
  await stands("send");
  expect(route.getAttribute("aria-disabled")).toBeNull();
});

test("a destination nothing can be routed to says so in the form", async () => {
  serving({ description: describes() });
  draw();
  await toThe();
  await screen.findByText("Nothing can be routed to Vault");
  expect(bar()).toBe("Route");
});

test("once routed, the keys walk from the state to what may follow and on to Next item", async () => {
  routing({
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: new Date(Date.now() + 60_000).toISOString(),
    state: "pending",
    target: {
      kind: "destination",
      destination: VAULT,
      capability: "append",
      arguments: {},
    },
  });
  draw();
  await toThe();
  await stands("send");
  const scrolled = vi.spyOn(Element.prototype, "scrollIntoView");
  scrolled.mockClear();
  await press("Enter");
  await stands("state");
  const moved = () =>
    scrolled.mock.contexts.filter(
      (one) => (one as Element).closest("[data-sent]") !== null,
    );
  expect(moved()).toHaveLength(0);
  // A second press is not a second decision.
  went.to = [];
  await press("Enter");
  await stands("state");
  expect(went.to).toEqual([]);

  await press("j");
  await stands("process");
  expect(moved()).toHaveLength(1);
  scrolled.mockRestore();
  await press("ArrowDown");
  await stands("save-template");
  await press("j");
  await stands("open");
  await press("j");
  await stands("next");
  await press("k");
  await stands("open");
  await press("k");
  await press("k");
  await press("Enter");
  await asks("where");
});

test("a delivery turned down is said on the state, in the destination's words", async () => {
  routing({
    id: "r",
    item: "one",
    at: "2026-09-03T10:00:00.000Z",
    until: "2026-09-03T10:00:05.000Z",
    state: "pending",
    target: aTarget,
  });
  draw();
  await toThe();
  await stands("send");
  await press("Enter");
  await stands("state");
  const said = noticeOf(
    {
      id: "a1",
      kind: "work-abandoned",
      subject: "one",
      by: { kind: "notemap" },
      at: "2026-09-03T10:00:06.000Z",
      detail: {
        work: "delivery",
        record: "r",
        destination: VAULT,
        failure: {
          code: "rejected-by-destination",
          detail: "gone/ is missing",
        },
      },
    } as Action,
    { nameOf: () => "Vault", about: () => "/items/one" },
  );
  notices.raise(said!);
  await waitFor(() =>
    expect(document.activeElement?.textContent).toMatch(
      /Rejected by Vault: gone\/ is missing/,
    ),
  );
  notices.clear();
});

test("a refusal leaves the person standing on Route, to press it again", async () => {
  const releases = holding("POST /v1/items/one/route");
  draw();
  await toThe();
  await asks("directory");
  await type("inbox");
  await press("Enter");
  await asks("filename");
  await press("Enter");
  await stands("send");
  await press("Enter");
  await vi.waitFor(() => expect(releases).toHaveLength(1));
  // Chromium takes the focus off a button that is disabled, as jsdom does not.
  const gone = document.body.appendChild(document.createElement("button"));
  gone.focus();
  gone.remove();
  releases.forEach((release) =>
    release(json(400, { error: { code: "arguments-invalid" } })),
  );
  await screen.findByText(/that destination needs different arguments/);
  await stands("send");
});
