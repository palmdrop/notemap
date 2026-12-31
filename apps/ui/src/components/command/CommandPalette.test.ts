import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { SvelteMap } from "svelte/reactivity";
import { tick } from "svelte";
import { afterEach, expect, test, vi } from "vitest";

import { anItem, json, routeOf } from "@notemap/client/testing";

import Access from "$components/settings/Access.svelte";
import Queue from "$components/queue/Queue.svelte";
import { commandPalette } from "$lib/command/command-palette.svelte";
import type { Command, Subject } from "$lib/command/command";
import { newCapture } from "$lib/capture/new-capture.svelte";
import { commandOf } from "$lib/command/stack.svelte";
import { theme } from "$lib/frame/theme.svelte";
import { quick } from "$lib/routing/quicking.svelte";
import { notices } from "$lib/status/notices.svelte";
import { address } from "$testing/address.svelte";
import { taking } from "$testing/command";
import { viewport } from "$testing/dom";
import { asked, client, pool } from "$testing/pool";

import Framed from "./CommandPalette.fixture.svelte";

vi.mock("$app/navigation", async () => ({
  ...(await import("$testing/router")),
  onNavigate: () => undefined,
}));
vi.mock("$app/state", async () => {
  const { page } = await import("$testing/address.svelte");
  return {
    page,
    updated: { current: false, check: () => Promise.resolve(false) },
    navigating: { to: null },
  };
});

afterEach(() => {
  commandPalette.close();
  notices.clear();
  theme.choose("auto");
  address.path = "/";
  void fireEvent.pointerDown(document.body);
});

const press = (key: string, more: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more });
const summon = () => press("k", { ctrlKey: true });

const line = () => screen.getByRole<HTMLInputElement>("combobox");
const type = (value: string) => fireEvent.input(line(), { target: { value } });
const shown = () => screen.queryByRole("dialog", { name: "Command palette" });
const options = () =>
  screen
    .queryAllByRole("option")
    .map((one) => one.textContent?.replace(/\s+/g, " ").trim());
const groups = () =>
  within(screen.getByRole("listbox"), "group").map((one) =>
    document
      .getElementById(one.getAttribute("aria-labelledby") ?? "")
      ?.textContent?.trim(),
  );
const within = (node: Element, role: string) => [
  ...node.querySelectorAll(`[role=${role}]`),
];
const marked = () => {
  const id = line().getAttribute("aria-activedescendant");
  return id === null
    ? undefined
    : document.getElementById(id)?.textContent?.replace(/\s+/g, " ").trim();
};

const run = () => undefined;

/** The frame with a surface that publishes these, and nothing of the pool's. */
async function offering(commands: () => readonly Command[]): Promise<void> {
  pool(() => json(200, { values: [] }));
  render(Framed, { commands });
  await waitFor(() => expect(commandOf("command-palette")).toBeDefined());
}

const TEXTS = { one: "Buy a lamp", two: "Read the paper" };

async function queue(): Promise<void> {
  const items = Object.entries(TEXTS).map(([id, text]) =>
    anItem(id, {
      payload: { type: "text", content: { text }, metadata: {}, assets: [] },
    }),
  );
  pool((request) =>
    routeOf(request) === "GET /v1/queue"
      ? json(200, { values: items })
      : json(200, { values: [] }),
  );
  render(Framed, { Surface: Queue });
  await screen.findByText(TEXTS.two);
}

const stamps = () => screen.getAllByRole("button", { name: /^\d{4}-\d{2}/ });

/** Long enough for a deed that should not have been done to reach the pool. */
const settled = () => new Promise((done) => setTimeout(done, 20));

const archived = (id: string) =>
  asked().some((route) => route.includes(id) && route.includes("archive"));

test("opens from the page, over a field, and closes on the same key", async () => {
  await offering(() => [{ id: "filter", run }]);
  await summon();
  expect(shown()).not.toBeNull();
  expect(document.activeElement).toBe(line());
  await summon();
  expect(shown()).toBeNull();

  const field = screen.getByLabelText("a field");
  field.focus();
  await summon();
  expect(shown()).not.toBeNull();
  await press("Escape");
  expect(shown()).toBeNull();
  expect(document.activeElement).toBe(field);
});

test("does not open over a dialog", async () => {
  await offering(() => []);
  const dialog = document.createElement("dialog");
  dialog.setAttribute("open", "");
  document.body.append(dialog);
  await summon();
  expect(shown()).toBeNull();
  dialog.remove();
});

test("offers nothing signed out", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/session"
      ? json(200, { authenticated: false, requiresCredentials: true })
      : json(200, { values: [] }),
  );
  render(Framed, { commands: () => [] });
  await screen.findByRole("button", { name: /sign in/i });

  await summon();
  expect(shown()).toBeNull();
  expect(commandOf("command-palette")).toBeUndefined();
});

test("signing out while it is open puts it away for good", async () => {
  let out = false;
  pool((request) =>
    routeOf(request) === "GET /v1/session"
      ? json(200, { authenticated: !out, requiresCredentials: true })
      : json(200, { values: [] }),
  );
  const { client } = await import("$testing/pool");
  render(Framed, { commands: () => [] });
  await waitFor(() => expect(commandOf("command-palette")).toBeDefined());
  await summon();
  expect(shown()).not.toBeNull();

  out = true;
  await client.logout();
  await waitFor(() => expect(shown()).toBeNull());
  expect(commandPalette.current).toBeUndefined();
});

test.each([
  [1300, "wide"],
  [390, "narrow"],
])("at %i wide it is the same box, and no button opens it", async (at) => {
  viewport(at);
  await offering(() => [{ id: "filter", run }]);
  expect(screen.queryByRole("button", { name: /command/i })).toBeNull();
  await summon();
  expect(shown()?.hasAttribute("data-sheet")).toBe(false);
  expect(options()[0]).toContain("Filter");
});

test("a line that names itself, over options grouped under what they act on", async () => {
  const on: Subject = { kind: "template", id: "t", name: "Todo" };
  await offering(() => [
    { id: "check", on, refusal: "Being checked.", run },
    { id: "delete", on, run },
    { id: "filter", run },
  ]);
  await summon();

  expect(groups()).toEqual(["Todo", "Commands"]);
  expect(options().slice(0, 3)).toEqual([
    "Delete",
    "Check again Being checked.",
    "List: Filter f",
  ]);
  const list = screen.getByRole("listbox", { name: "Commands" });
  expect(line().getAttribute("aria-controls")).toBe(list.id);
  expect(marked()).toBe("Delete");
  const refused = screen.getByRole("option", { name: /Check again/ });
  expect(refused.getAttribute("aria-disabled")).toBe("true");
});

test("a refused command does nothing and leaves the box open", async () => {
  const taken = vi.fn();
  await offering(() => [{ id: "filter", refusal: "not now", run: taken }]);
  await summon();
  await type("filter");
  await press("Enter");
  await fireEvent.mouseDown(screen.getByRole("option", { name: /Filter/ }));

  expect(taken).not.toHaveBeenCalled();
  expect(shown()).not.toBeNull();
});

test("the arrows walk the rows round, and typing marks the first again", async () => {
  await offering(() => [
    { id: "filter", run },
    { id: "attach", run },
  ]);
  await summon();
  expect(marked()).toBe("List: Filter f");
  await press("ArrowDown");
  expect(marked()).toBe("Attach");
  await press("ArrowUp");
  await press("ArrowUp");
  expect(marked()).toBe("Go to: Settings → Appearance");
  await type("fil");
  expect(marked()).toBe("List: Filter f");

  await type("zzzz");
  expect(screen.getByRole("status", { name: "" })).toBeDefined();
  expect(screen.getByText("Nothing matches.")).toBeDefined();
  await press("Enter");
  expect(shown()).not.toBeNull();
});

test("typing brings the first row back into view, though it was marked already", async () => {
  await offering(() => [{ id: "filter", run }]);
  await summon();
  const scrolled = vi.fn();
  screen.getByRole("listbox").parentElement!.scrollTo = scrolled;
  const before = marked();
  await type("f");

  expect(marked()).toBe(before);
  expect(scrolled).toHaveBeenCalledWith({ top: 0 });
});

test("a pointer marks a row when it moves, not when a row comes under it", async () => {
  await offering(() => [
    { id: "filter", run },
    { id: "attach", run },
  ]);
  await fireEvent.pointerMove(document.body, { screenX: 5, screenY: 5 });
  await summon();
  const attach = screen.getByText("Attach");
  await fireEvent.mouseEnter(attach);
  await fireEvent.pointerMove(attach, { screenX: 5, screenY: 5 });
  expect(marked()).toBe("List: Filter f");

  await fireEvent.pointerMove(attach, { screenX: 6, screenY: 5 });
  expect(marked()).toBe("Attach");
});

test("has gone, and given the caret back, before what is taken runs", async () => {
  const seen: unknown[] = [];
  await offering(() => [
    {
      id: "filter",
      run: () => {
        seen.push(
          document.querySelector("dialog[open]"),
          document.activeElement,
        );
      },
    },
  ]);
  const field = screen.getByLabelText("a field");
  field.focus();
  await summon();
  await fireEvent.mouseDown(screen.getByRole("option", { name: /Filter/ }));

  expect(seen).toEqual([null, field]);
  expect(shown()).toBeNull();
});

test("the caret is back where it was in its field, as well as the focus", async () => {
  await offering(() => []);
  const field = screen.getByLabelText<HTMLInputElement>("a field");
  field.value = "half a thought";
  field.focus();
  field.setSelectionRange(4, 6);
  await summon();
  field.setSelectionRange(0, 0);
  await press("Escape");

  expect(document.activeElement).toBe(field);
  expect([field.selectionStart, field.selectionEnd]).toEqual([4, 6]);
});

test("goes to a page by its name", async () => {
  await offering(() => []);
  await summon();
  await type("go to feed");
  await press("Enter");
  expect(address.path).toBe("/feed");

  for (const said of ["appearance", "settings app"]) {
    await summon();
    await type(said);
    expect(marked()).toBe("Go to: Settings → Appearance");
    await press("Escape");
  }
});

test("New capture has the caret in the queue's box on a wide window, and is the page on a narrow one", async () => {
  viewport(1300);
  await queue();
  await fireEvent.click(stamps()[0]!);
  await summon();
  await type("new capture");
  expect(marked()).toBe("New capture");
  await press("Enter");
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByLabelText("What to capture"),
    ),
  );
  expect(address.path).toBe("/");

  viewport(500);
  await summon();
  await type("new capture");
  await press("Enter");
  expect(address.path).toBe("/capture");
});

test("New capture goes to the queue from another page", async () => {
  viewport(1300);
  address.path = "/feed";
  await offering(() => []);
  await summon();
  await type("new capture");
  await press("Enter");
  await waitFor(() => expect(newCapture.wanted).toBe(true));
  expect(address.path).toBe("/");
  newCapture.taken();
});

test("a second step lists the choices, and steps back to what was typed", async () => {
  await offering(() => []);
  await summon();
  await type("them");
  expect(marked()).toBe("Theme…");
  await press("Enter");

  expect(screen.getByRole("listbox", { name: "Theme" })).toBeDefined();
  expect(options()).toEqual(["Auto", "Light", "Dark"]);
  expect(line().value).toBe("");
  await press("Escape");
  expect(line().value).toBe("them");
  expect(marked()).toBe("Theme…");

  await press("Enter");
  await type("d");
  await press("Backspace");
  expect(options()).toEqual(["Dark"]);
  await type("");
  await press("Backspace");
  expect(line().value).toBe("them");

  await press("Enter");
  await type("dar");
  await press("Enter");
  expect(theme.choice).toBe("dark");
  expect(shown()).toBeNull();

  await summon();
  await press("Escape");
  expect(shown()).toBeNull();
});

test("a key on a command with choices opens the box on them, even for one", async () => {
  const taken = vi.fn();
  await offering(() => [
    { id: "filter", choices: [{ key: "a", label: "Only", run: taken }] },
  ]);
  await press("f");
  expect(options()).toEqual(["Only"]);
  await press("Escape");
  expect(options()[0]).toBe("List: Filter… f");
  await press("Enter");
  await press("Enter");
  expect(taken).toHaveBeenCalledTimes(1);
});

test("a choice that goes while the box is open leaves nothing marked, and the last one the list", async () => {
  const taken = vi.fn();
  const held = new SvelteMap([
    ["a", "Phone"],
    ["b", "Laptop"],
  ]);
  await offering(() => [
    {
      id: "filter",
      choices: [...held].map(([key, label]) => ({ key, label, run: taken })),
    },
  ]);
  await press("f");
  held.delete("a");
  await tick();
  expect(marked()).toBeUndefined();
  await press("Enter");
  expect(taken).not.toHaveBeenCalled();

  held.delete("b");
  await tick();
  expect(screen.getByRole("listbox", { name: "Commands" })).toBeDefined();
});

test("discards the row its heading names", async () => {
  await queue();
  await fireEvent.click(stamps()[0]!);
  await summon();
  expect(groups()[0]).toContain(TEXTS.one);

  await type("dis");
  await press("Enter");
  await waitFor(() => expect(archived("one")).toBe(true));
  expect(archived("two")).toBe(false);
});

test("the subject's commands go when the selection moves on, and are not offered for the next", async () => {
  await queue();
  await fireEvent.click(stamps()[0]!);
  await summon();
  await type("dis");
  expect(marked()).toContain("Discard");

  await fireEvent.click(stamps()[1]!);
  expect(commandOf("discard")?.on).toMatchObject({ item: { id: "two" } });
  expect(screen.queryByRole("option", { name: /Discard/ })).toBeNull();
  expect(marked()).toBeUndefined();
  await press("Enter");
  await settled();
  expect(archived("one") || archived("two")).toBe(false);
});

test("does nothing where giving the caret back lets the subject go", async () => {
  viewport(1300);
  await queue();
  screen.getByLabelText("What to capture").focus();
  await fireEvent.click(stamps()[0]!);
  await summon();
  await type("dis");
  expect(marked()).toContain("Discard");

  await press("Enter");
  expect(shown()).toBeNull();
  expect(commandOf("discard")).toBeUndefined();
  await settled();
  expect(archived("one")).toBe(false);
});

test("a batch's discard asks what its button asks", async () => {
  await queue();
  await fireEvent.click(stamps()[0]!, { ctrlKey: true });
  await fireEvent.click(stamps()[1]!, { ctrlKey: true });
  await summon();
  expect(groups()[0]).toBe("2 selected");

  await type("discard");
  await press("Enter");
  expect(await screen.findByText("Discard 2 items?")).toBeDefined();
  expect(archived("one")).toBe(false);
});

test("search, tag and edit have the caret afterwards", async () => {
  viewport(1300);
  await queue();
  await summon();
  await type("search");
  await press("Enter");
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole("searchbox")),
  );
  (document.activeElement as HTMLElement).blur();

  await fireEvent.click(stamps()[0]!);
  await summon();
  await type("tag");
  await press("Enter");
  await waitFor(() =>
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Add a tag",
    ),
  );
  await press("Escape");

  await summon();
  await type("edit");
  await press("Enter");
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByLabelText("What it says")),
  );
});

test("Tag has the caret where the capture box had it", async () => {
  viewport(1300);
  await queue();
  const box = screen.getByLabelText("What to capture");
  box.focus();
  await summon();
  await type("tag");
  await press("Enter");
  await waitFor(() =>
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Tag the capture",
    ),
  );

  await press("Escape");
  expect(
    screen.queryByRole("combobox", { name: "Tag the capture" }),
  ).toBeNull();
});

test("Manual's fields in place keep what is typed while the box is over them", async () => {
  viewport(1300);
  await queue();
  await fireEvent.click(stamps()[0]!);
  await taking("manual");
  const field = await screen.findByLabelText<HTMLInputElement>("Where it went");
  field.focus();
  await fireEvent.input(field, { target: { value: "Apple Notes" } });

  await summon();
  await settled();
  await press("Escape");
  await settled();
  expect(document.activeElement).toBe(field);
  expect(field.value).toBe("Apple Notes");
});

test("a token is revoked from the box by its name", async () => {
  const held = [
    { id: "a", name: "Phone", createdAt: "2026-08-30T09:00:00.000Z" },
    { id: "b", name: "Laptop", createdAt: "2026-08-30T09:00:00.000Z" },
  ];
  pool((request) => {
    const route = routeOf(request);
    if (route === "GET /v1/session") {
      return json(200, {
        authenticated: true,
        requiresCredentials: true,
        identity: { kind: "session", id: "abc" },
      });
    }
    if (route === "GET /v1/tokens") return json(200, { values: held });
    return json(200, { values: [] });
  });
  render(Framed, { Surface: Access });
  await screen.findByText("Laptop");
  await waitFor(() =>
    expect(commandOf("revoke-token")?.refusal).toBeUndefined(),
  );

  await summon();
  await type("revoke");
  expect(marked()).toBe("Settings: Revoke a token…");
  await press("Enter");
  await type("lap");
  await press("Enter");
  expect(await screen.findByText("Revoke Laptop?")).toBeDefined();
  expect(asked()).not.toContain("DELETE /v1/tokens/b");
  await fireEvent.click(
    screen
      .getAllByRole("button", { name: "Revoke" })
      .find((one) => one.closest("dialog") !== null)!,
  );
  await waitFor(() => expect(asked()).toContain("DELETE /v1/tokens/b"));
  expect(asked()).not.toContain("DELETE /v1/tokens/a");
});

test("a key changed while the box is open is redrawn beside its command", async () => {
  pool((request) =>
    routeOf(request) === "PATCH /v1/settings"
      ? json(200, { values: [{ name: "keys", value: { notices: "x" } }] })
      : json(200, { values: [] }),
  );
  render(Framed);
  await summon();
  await type("notices");
  expect(options()[0]).toBe("Notices n");

  await client.settings.change("keys", { command: "notices", key: "x" });
  await waitFor(() => expect(options()[0]).toBe("Notices x"));
});

test("a character that is the box's own key is typed into its line, and closes nothing", async () => {
  pool((request) =>
    routeOf(request) === "GET /v1/settings"
      ? json(200, {
          values: [{ name: "keys", value: { "command-palette": "p" } }],
        })
      : json(200, { values: [] }),
  );
  await client.settings.load();
  render(Framed);
  await press("p");
  await screen.findByRole("dialog", { name: "Command palette" });

  await press("p");
  expect(shown()).not.toBeNull();
});

test("Route taken from it opens the route form, the caret in its first line", async () => {
  await queue();
  await fireEvent.click(stamps()[0]!);
  await summon();
  await type("rou");
  expect(marked()).toMatch(/^Route/);
  await press("Enter");

  await screen.findByRole("dialog", { name: "route" });
  expect(shown()).toBeNull();
  await waitFor(() =>
    expect(document.activeElement).toBe(
      screen.getByRole("combobox", { name: "where" }),
    ),
  );
  quick.close();
});
