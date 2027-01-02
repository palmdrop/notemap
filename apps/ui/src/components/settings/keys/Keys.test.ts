import { fireEvent, render, screen, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { chordFor } from "$lib/command/binding.svelte";
import { CATALOGUE, COMMAND_IDS, type CommandId } from "$lib/command/catalogue";
import { commandOf } from "$lib/command/stack.svelte";
import { asked, client, pool, sent } from "$testing/pool";
import { taking } from "$testing/command";

import Keys from "./Keys.svelte";

vi.mock("$app/navigation", () => import("$testing/router"));

type Held = Record<string, string | null>;
type Change = { command: string; key?: string | null; reset?: true };

/** A pool that keeps the keys as the daemon does, refusing a change to `refusing`. */
function keeping(start: Held = {}, refusing?: string) {
  const held: Held = { ...start };
  return pool(async (request) => {
    const route = routeOf(request);
    if (route === "PATCH /v1/settings") {
      const { keys } = (await request.clone().json()) as { keys: Change };
      if (keys.command === refusing) {
        return json(422, {
          error: { code: "pool-setting-full", setting: "keys", limit: 500 },
        });
      }
      if (keys.reset === true) delete held[keys.command];
      else held[keys.command] = keys.key ?? null;
    } else if (route !== "GET /v1/settings") {
      return json(404, { error: { code: "unknown-route" } });
    }
    return json(200, { values: [{ name: "keys", value: { ...held } }] });
  });
}

async function opened(start: Held = {}, refusing?: string) {
  const transport = keeping(start, refusing);
  render(Keys);
  await waitFor(() => expect(client.settings.held).toBeDefined());
  await tick();
  return transport;
}

const row = (id: CommandId): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-command="${id}"]`);
  if (found === null) throw new Error(`${id} is not listed`);
  return found;
};
const words = (id: CommandId) => row(id).textContent?.replace(/\s+/g, " ");
const button = (id: CommandId) =>
  row(id).querySelector<HTMLElement>("[data-key]");
const ways = (id: CommandId) =>
  [...row(id).querySelectorAll<HTMLElement>("button:not([data-key])")].map(
    (one) => ({
      one,
      word: (one.getAttribute("aria-label") ?? one.textContent ?? "").trim(),
    }),
  );
const way = (id: CommandId, word: string) => {
  const found = ways(id).find((each) => each.word.startsWith(word));
  if (found === undefined) throw new Error(`${id} offers no ${word}`);
  return found.one;
};
const offers = (id: CommandId) =>
  ways(id).map(({ word }) => word.split(" the shortcut")[0]);

const press = (key: string, more: KeyboardEventInit = {}) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, ...more });
async function waitingOn(id: CommandId) {
  await fireEvent.click(button(id) as HTMLElement);
  expect(words(id)).toContain("Press a key…");
}

/** Every press that got past the section. */
const past = vi.fn();
beforeEach(() => {
  past.mockClear();
  window.addEventListener("keydown", past);
});
afterEach(() => window.removeEventListener("keydown", past));

const shown = () =>
  [...document.querySelectorAll<HTMLElement>("[data-command]")].map(
    (one) => one.dataset["command"] as CommandId,
  );

test("lists every command once, group by group, named as the command palette names it", async () => {
  await opened({ discard: "z", copy: null });

  expect([...shown()].sort()).toEqual([...COMMAND_IDS].sort());
  const groups = shown().map((id) => CATALOGUE[id].group);
  expect(groups.filter((one, at) => one !== groups[at - 1])).toEqual([
    ...new Set(groups),
  ]);
  expect(words("discard")).toContain("Capture: Discard z");
  expect(words("copy")).toContain("Capture: Copy Not bound");
  expect(words("down")).toContain("List: Next row j");
  expect(words("notices")).toMatch(/^ ?Notices n/);
  expect(words("go-feed")).toContain("Go to: Feed Not bound");
  screen.getByRole("button", { name: "Capture: Discard z" });
});

test("the line narrows by name and by key, a letter as it is spelled", async () => {
  await opened();
  const type = (value: string) =>
    fireEvent.input(screen.getByLabelText("Find a command"), {
      target: { value },
    });

  await type("undiscard");
  expect(shown()).toEqual(["undiscard"]);
  await type("refused capture: cop");
  expect(shown()).toEqual(["copy-refused"]);
  await type("ctrl+k");
  expect(shown()).toEqual(["command-palette"]);
  await type("/");
  expect(shown()).toEqual(["search"]);
  await type("zzzz");
  expect(shown()).toEqual([]);
  screen.getByText("Nothing matches.");
});

test("a row pressed takes the next key, which reaches nothing else", async () => {
  await opened();
  await waitingOn("discard");

  await press("Shift");
  expect(words("discard")).toContain("Press a key…");
  await press("z");

  await waitFor(() => expect(words("discard")).toContain("Discard z"));
  expect(await sent()).toEqual([{ keys: { command: "discard", key: "z" } }]);
  expect(past).not.toHaveBeenCalled();
  expect(chordFor("discard")).toBe("z");
  await screen.findByText("Discard is now z.");
  expect(document.activeElement).toBe(button("discard"));

  await press("j");
  expect(past).toHaveBeenCalledTimes(1);
});

test("the key that pressed the row, held down, is not taken for it", async () => {
  await opened();
  await waitingOn("discard");

  await press("Enter", { repeat: true });
  expect(words("discard")).toContain("Press a key…");
});

test("a press that cannot be a key says why, and the row goes on waiting", async () => {
  await opened();
  await waitingOn("discard");

  await press("a", { ctrlKey: true });
  expect(words("discard")).toContain("Ctrl+a is for editing text.");
  expect(words("discard")).toContain("Press a key…");
  expect(asked()).not.toContain("PATCH /v1/settings");
});

test("esc, leaving the row, and the key it has all change nothing", async () => {
  await opened();
  const stopped = () => expect(words("discard")).toContain("Discard D");

  await waitingOn("discard");
  await press("Escape");
  stopped();
  expect(past).not.toHaveBeenCalled();

  await waitingOn("discard");
  await fireEvent.blur(button("discard") as HTMLElement);
  stopped();

  await waitingOn("discard");
  await press("Tab");
  stopped();
  expect(past).toHaveBeenCalledTimes(1);

  await waitingOn("discard");
  await press("D");
  stopped();
  expect(asked()).not.toContain("PATCH /v1/settings");
});

test("a key that is taken is asked about before anything is sent", async () => {
  await opened();
  await waitingOn("tag");
  await press("D");

  expect(words("tag")).toContain("D is used by Discard.");
  expect(offers("tag")).toEqual(["Take it", "Use for both", "Cancel"]);
  expect(document.activeElement).toBe(way("tag", "Cancel"));
  expect(asked()).not.toContain("PATCH /v1/settings");

  await fireEvent.click(way("tag", "Cancel"));
  expect(words("tag")).toContain("Tag t");
  expect(asked()).not.toContain("PATCH /v1/settings");
  await waitFor(() => expect(document.activeElement).toBe(button("tag")));
});

test("esc on the question cancels it, and goes no further", async () => {
  await opened();
  await waitingOn("tag");
  await press("D");
  await press("n");
  expect(words("tag")).toContain("D is used by Discard.");
  await press("Escape");

  expect(words("tag")).toContain("Tag t");
  expect(past).not.toHaveBeenCalled();
});

test("taking it leaves the other with no key, once this one has it", async () => {
  await opened();
  await waitingOn("tag");
  await press("e");
  expect(words("tag")).toContain("e is used by Edit and Write.");
  await fireEvent.click(way("tag", "Take it"));

  await waitFor(() => expect(words("write")).toContain("Not bound"));
  expect(words("edit")).toContain("Not bound");
  expect(words("tag")).toContain("Tag e");
  expect(await sent()).toEqual([
    { keys: { command: "tag", key: "e" } },
    { keys: { command: "edit", key: null } },
    { keys: { command: "write", key: null } },
  ]);
  await screen.findByText("Tag is now e. Edit and Write are not bound.");
});

test("using it for both says so on both rows", async () => {
  await opened();
  await waitingOn("tag");
  await press("D");
  await fireEvent.click(way("tag", "Use for both"));

  await waitFor(() =>
    expect(words("tag")).toContain("Tag Also used by Discard"),
  );
  expect(words("discard")).toContain("Also used by Tag");
  expect(await sent()).toHaveLength(1);
});

test("clear takes a key away, and reset puts the default back", async () => {
  await opened();
  expect(offers("discard")).toEqual(["Clear"]);
  expect(offers("go-feed")).toEqual([]);

  await fireEvent.click(way("discard", "Clear"));
  await waitFor(() => expect(words("discard")).toContain("Not bound"));
  expect(offers("discard")).toEqual(["Reset"]);
  await waitFor(() => expect(document.activeElement).toBe(button("discard")));

  await fireEvent.click(way("discard", "Reset"));
  await waitFor(() => expect(words("discard")).toContain("Discard D"));
  expect(offers("discard")).toEqual(["Clear"]);
  expect(await sent()).toEqual([
    { keys: { command: "discard", key: null } },
    { keys: { command: "discard", reset: true } },
  ]);
});

test("pressing its default again removes the change rather than storing it", async () => {
  await opened({ discard: "z" });
  await waitingOn("discard");
  await press("D");

  await waitFor(() => expect(words("discard")).toContain("Discard D"));
  expect(await sent()).toEqual([{ keys: { command: "discard", reset: true } }]);
});

test("a key of its own cleared from a command that came with none is no change at all", async () => {
  await opened({ "go-feed": "g" });
  await fireEvent.click(way("go-feed", "Clear"));

  await waitFor(() => expect(words("go-feed")).toContain("Not bound"));
  expect(await sent()).toEqual([{ keys: { command: "go-feed", reset: true } }]);
});

test("a default that is another's by now is asked about when it is put back", async () => {
  await opened({ discard: "z", tag: "D" });
  await fireEvent.click(way("discard", "Reset"));

  expect(words("discard")).toContain("D is used by Tag.");
  expect(asked()).not.toContain("PATCH /v1/settings");
});

test("reset all asks first, and leaves a command this shell does not know", async () => {
  await opened({ discard: "z", copy: null, later: "q" });

  await taking("reset-keys");
  await fireEvent.click(await screen.findByRole("button", { name: "Keep" }));
  expect(asked()).not.toContain("PATCH /v1/settings");

  await taking("reset-keys");
  await fireEvent.click(await screen.findByRole("button", { name: "Reset" }));
  await waitFor(() => expect(words("copy")).toContain("Copy c"));
  expect(words("discard")).toContain("Discard D");
  expect(client.settings.value("keys")).toEqual({ later: "q" });
  await waitFor(() =>
    expect(commandOf("reset-keys")?.refusal).toBe(
      "No shortcut has been changed.",
    ),
  );
});

test("esc and save are listed with their key, and nothing to press", async () => {
  await opened();
  for (const id of ["back", "commit"] as const) {
    expect(row(id).querySelector("button")).toBeNull();
    expect(words(id)).toContain("Cannot be changed");
  }
  expect(words("back")).toContain("Esc");
  expect(words("commit")).toContain("Ctrl+Enter");
});

test("says what a chosen key cannot do", async () => {
  await opened({ "command-palette": "p", tag: "mod+j" });

  expect(words("command-palette")).toContain("Not while typing");
  expect(words("discard")).not.toContain("Not while typing");
  expect(words("tag")).toContain("The browser may keep it");
});

test("out of reach the keys are read and not changed", async () => {
  const transport = await opened({ discard: "z" });
  transport.unreachable(true);
  await client.settings.load().catch(() => undefined);

  await screen.findByText(
    "The pool is out of reach. Shortcuts can be read but not changed.",
  );
  expect(words("discard")).toContain("Discard z");
  await fireEvent.click(button("discard") as HTMLElement);
  expect(words("discard")).not.toContain("Press a key…");
  expect(way("discard", "Clear").hasAttribute("disabled")).toBe(true);
});

test("a change the pool refuses is said on its row, and the key stands", async () => {
  await opened({}, "tag");
  await waitingOn("tag");
  await press("z");

  await waitFor(() =>
    expect(words("tag")).toContain(
      "500 shortcuts have been changed, the most this pool can keep",
    ),
  );
  expect(button("tag")?.textContent?.trim()).toBe("t");
});

test("a take that stops halfway says what did change, and can be finished", async () => {
  await opened({}, "discard");
  await waitingOn("tag");
  await press("D");
  await fireEvent.click(way("tag", "Take it"));

  await waitFor(() =>
    expect(words("tag")).toContain(
      "Tag is now D, but Discard still has it too: 500 shortcuts",
    ),
  );
  await waitFor(() => expect(document.activeElement).toBe(button("tag")));

  await waitingOn("tag");
  await press("D");
  expect(words("tag")).toContain("D is used by Discard.");
});
