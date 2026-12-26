import { cleanup, fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { json, routeOf } from "@notemap/client/testing";

import { asked, pool } from "$testing/pool";
import { viewport } from "$testing/dom";
import PathLine from "./PathLine.svelte";

const VAULT = "019a3f2c-0e6e-7c31-9f3a-6b1f2d5c4a77";

type Entry = { label: string; value?: string; scope?: string };

const answered = (entries: readonly Entry[], truncated = false) => ({
  kind: "answered",
  entries,
  truncated,
});

const folder = (label: string, scope: string): Entry => ({ label, scope });
const file = (label: string, value: string): Entry => ({ label, value });

/**
 * Places routed to before are the composer's to read, and it hands them down.
 * Held here so a test naming them still reads as one arrangement.
 */
let offered: readonly Record<string, unknown>[] = [];

/** A vault answering per scope, the way `filesystemCandidates` does. */
function serving(
  answerAt: (scope: string | undefined) => Record<string, unknown>,
  places: readonly Record<string, unknown>[] = [],
) {
  offered = places;
  return pool((request) => {
    const route = routeOf(request);
    if (route.endsWith("/candidates")) {
      const scope = new URL(request.url).searchParams.get("scope") ?? undefined;
      return json(200, answerAt(scope));
    }
    if (route.endsWith("/remembered")) {
      return json(200, { truncated: false, places });
    }
    return json(404, { error: { code: "unknown-route" } });
  });
}

const used = (
  value: string,
  uses: number,
  lastAt = "2026-09-01T10:00:00.000Z",
) => ({
  value,
  uses,
  lastAt,
});

const TREE: Record<string, readonly Entry[]> = {
  "": [folder("journal", "journal"), folder("projects", "projects")],
  projects: [
    folder("kontradiktion", "projects/kontradiktion"),
    folder("notemap", "projects/notemap"),
  ],
  "projects/notemap": [
    folder("notes", "projects/notemap/notes"),
    file("readme.md", "projects/notemap/readme.md"),
  ],
};

const servingTree = () =>
  serving((scope) => {
    const entries = TREE[scope ?? ""];
    return entries === undefined
      ? { kind: "unreachable", detail: `${String(scope)}: ENOENT` }
      : answered(entries);
  });

/**
 * The line is controlled, so the harness holds the value the way the composer
 * does and re-renders on every change.
 */
function draw(value = "", said: unknown = undefined) {
  const { rerender } = render(PathLine, {
    props: {
      destination: VAULT,
      capability: "create-or-append",
      field: "path",
      label: "where",
      value,
      said,
      places: offered,
      onchange: (next: string) => {
        held = next;
        void rerender({ value: next } as never);
      },
    } as never,
  });

  let held = value;
  return {
    line: () => screen.getByRole("combobox") as HTMLInputElement,
    value: () => held,
    type: async (next: string) => {
      held = next;
      await rerender({ value: next } as never);
    },
  };
}

const settled = () =>
  vi.waitFor(() => expect(asked().length).toBeGreaterThan(0));

test("draws the levels along the path, each with its siblings", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");

  const places = screen.getByRole("listbox", { name: "places" });
  const drawn = [...places.querySelectorAll('[role="option"]')].map((each) =>
    each.textContent?.trim(),
  );

  expect(drawn).toEqual([
    "journal/",
    "projects/",
    "kontradiktion/",
    "notemap/",
    "notes/",
    "readme.md",
  ]);
  expect(line.value()).toBe("projects/notemap/");
});

const SAID = { content: { text: "Picker needs a trail" }, item: "item-1" };

/** The trail the line names is bold all the way down, not only the row the walk is on. */
test("draws the trail the line names in bold, down to the note", async () => {
  servingTree();
  draw("projects/notemap/readme.md", SAID);

  const projects = await screen.findByText("projects/");
  const journal = screen.getByText("journal/");
  const notemap = screen.getByText("notemap/");
  const readme = await screen.findByText("readme.md");

  const onTrail = (row: HTMLElement) =>
    row.closest("[role='option']")?.hasAttribute("data-walk");
  expect(onTrail(projects)).toBe(true);
  expect(onTrail(notemap)).toBe(true);
  expect(onTrail(readme)).toBe(true);
  // A sibling off the trail is not bold just for being drawn.
  expect(onTrail(journal)).toBe(false);
});

test("walking, draws only the row walked to in bold", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  const notes = await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "ArrowDown" });
  await fireEvent.keyDown(line.line(), { key: "ArrowDown" });

  const bold = screen
    .getAllByRole("option")
    .filter((row) => row.hasAttribute("data-walk"))
    .map((row) => row.textContent?.trim());
  expect(bold).toEqual(["readme.md"]);
  expect(notes.closest("[role='option']")?.hasAttribute("data-walk")).toBe(
    false,
  );
});

/**
 * The tree shows every level at once, so pointing at one is going there — not
 * adding its name to the end of what is typed, which made folders nobody meant.
 */
test("drills down to a folder taken from a level above the caret", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.mouseDown(screen.getByText("journal/"));

  expect(line.value()).toBe("journal/");
});

test("drills down to a folder taken from a level between", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.mouseDown(screen.getByText("kontradiktion/"));

  expect(line.value()).toBe("projects/kontradiktion/");
});

test("takes a note as the whole line, so what happens next is an append", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  const note = await screen.findByText("readme.md");
  await fireEvent.mouseDown(note);

  expect(line.value()).toBe("projects/notemap/readme.md");
});

test("takes a folder under the caret without repeating the path", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await fireEvent.mouseDown(await screen.findByText("notes/"));

  expect(line.value()).toBe("projects/notemap/notes/");
});

test("asks once per level along the path", async () => {
  servingTree();
  draw("projects/notemap/");

  await screen.findByText("notes/");

  const scopes = asked().filter((route) => route.includes("/candidates"));
  expect(scopes).toHaveLength(3);
});

/** Drawing an answer is not a reason to ask again: the path is what asks. */
test("asks nothing more once the levels are drawn and the path has not changed", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  try {
    servingTree();
    draw("projects/notemap/");

    await screen.findByText("notes/");
    // Many times the debounce: a loop would have asked again by now.
    await vi.advanceTimersByTimeAsync(10_000);

    const scopes = asked().filter((route) => route.includes("/candidates"));
    expect(scopes).toHaveLength(3);
  } finally {
    vi.useRealTimers();
  }
});

test("narrows the deepest level to what is typed, and leaves the rest whole", async () => {
  servingTree();
  draw("projects/notemap/no");

  await screen.findByText("notes/");

  expect(screen.queryByText("readme.md")).toBeNull();
  expect(screen.getByText("kontradiktion/")).toBeDefined();
});

test("completes the segment under the caret with Tab", async () => {
  servingTree();
  const line = draw("pro");

  await screen.findByText("projects/");
  await fireEvent.keyDown(line.line(), { key: "Tab" });

  expect(line.value()).toBe("projects/");
});

/**
 * The line is what the composer is for, and leaving it is a gesture worth
 * making deliberately: `⇧⇥`, or the pointer.
 */
test("tab with nothing to complete does nothing rather than handing focus away", async () => {
  servingTree();
  const line = draw("zz");

  await settled();

  const went = fireEvent.keyDown(line.line(), { key: "Tab" });
  // `fireEvent` answers false where the default was prevented.
  expect(await went).toBe(false);
  expect(line.value()).toBe("zz");
});

test("keeps no floor where there is no tree to hold up", async () => {
  serving(() => ({ kind: "unreachable", detail: "not mounted" }));
  draw("");

  await screen.findByText("best effort");
  expect(
    screen.getByRole("listbox", { name: "places" }).className,
  ).not.toContain("min-h-[12.5rem]");
});

test("completes only as far as several matches agree", async () => {
  serving(() =>
    answered([folder("projects", "projects"), folder("promises", "promises")]),
  );
  const line = draw("p");

  await screen.findByText("projects/");
  await fireEvent.keyDown(line.line(), { key: "Tab" });

  expect(line.value()).toBe("pro");
});

test("descends when a folder is taken, keeping what came before it", async () => {
  servingTree();
  const line = draw("projects/");

  await screen.findByText("notemap/");
  await fireEvent.mouseDown(screen.getByText("notemap/"));

  expect(line.value()).toBe("projects/notemap/");
});

test("pops the whole segment when backspace lands at its head", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  line.line().setSelectionRange(17, 17);
  await fireEvent.keyDown(line.line(), { key: "Backspace" });

  expect(line.value()).toBe("projects/");
});

test("leaves an ordinary backspace to the input", async () => {
  servingTree();
  const line = draw("projects/note");

  await screen.findByText("notemap/");
  line.line().setSelectionRange(13, 13);
  await fireEvent.keyDown(line.line(), { key: "Backspace" });

  expect(line.value()).toBe("projects/note");
});

test("escape clears the half-typed name and keeps the folders taken", async () => {
  servingTree();
  const line = draw("projects/note");

  await screen.findByText("notemap/");
  await fireEvent.keyDown(line.line(), { key: "Escape" });

  expect(line.value()).toBe("projects/");
});

test("escape drops the last folder taken where nothing is being typed", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "Escape" });
  expect(line.value()).toBe("projects/");

  await fireEvent.keyDown(line.line(), { key: "Escape" });
  expect(line.value()).toBe("");
});

test("escape on an empty line is left to the field, which leaves it", async () => {
  servingTree();
  const line = draw("");

  await settled();
  const unanswered = await fireEvent.keyDown(line.line(), { key: "Escape" });

  expect(unanswered).toBe(true);
  expect(line.value()).toBe("");
});

/**
 * Down the tree as it is drawn, not one level of it: the pointer takes any row,
 * so the arrows reach any row, or they are two different trees.
 */
test("moves on past the folder's level to the rest of the drawn tree", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  for (let press = 0; press < 3; press += 1) {
    await fireEvent.keyDown(line.line(), { key: "ArrowDown" });
  }
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("journal/");
});

/** A folder just taken is where the next pick is looked for. */
test("the first arrow lands inside the folder the line names", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "ArrowDown" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/notes/");
});

test("the first up arrow lands on the last row inside the folder the line names", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "ArrowUp" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/readme.md");
});

/** The `+` rows are drawn but not walked, so the walk starts beside them. */
test("the first arrow lands inside the deepest folder that is there where the rest is still to be made", async () => {
  servingTree();
  const line = draw("projects/notemap/new/", SAID);

  await screen.findByText("+ new/");
  await fireEvent.keyDown(line.line(), { key: "ArrowDown" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/notes/");
});

test("the first arrow lands on what the typed segment matches", async () => {
  servingTree();
  const line = draw("projects/no");

  await screen.findByText("notemap/");
  await fireEvent.keyDown(line.line(), { key: "ArrowDown" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/");
});

/** Which is the whole point of reaching them: a folder two levels up is takeable. */
test("takes an ancestor's sibling the arrows reached", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "ArrowUp" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/readme.md");
});

test("tab turns the segment through the names that match it, and back to what was typed", async () => {
  serving(() =>
    answered([
      folder("and-so", "and-so"),
      folder("and so", "and so"),
      folder("elsewhere", "elsewhere"),
    ]),
  );
  const line = draw("andso");

  await screen.findByText("and-so/");
  const pressed = () => fireEvent.keyDown(line.line(), { key: "Tab" });
  await pressed();
  expect(line.value()).toBe("and-so");
  await pressed();
  expect(line.value()).toBe("and so");
  await pressed();
  expect(line.value()).toBe("andso");
  await pressed();
  expect(line.value()).toBe("and-so");
});

test("enter takes the name tab turned to", async () => {
  serving(() =>
    answered([folder("and-so", "and-so"), folder("and so", "and so")]),
  );
  const line = draw("andso");

  await screen.findByText("and-so/");
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("and so/");
});

test("tab turns on through what several matches share once they agree no further", async () => {
  serving(() =>
    answered([folder("projects", "projects"), folder("promises", "promises")]),
  );
  const line = draw("p");

  await screen.findByText("projects/");
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  expect(line.value()).toBe("pro");
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  expect(line.value()).toBe("projects");
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  expect(line.value()).toBe("promises");
});

test("enter with nothing picked completes what is typed", async () => {
  servingTree();
  const line = draw("projects/no");

  await screen.findByText("notemap/");
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/");
});

test("enter with nothing to complete does nothing", async () => {
  servingTree();
  const line = draw("projects/notemap/");

  await screen.findByText("notes/");
  await fireEvent.keyDown(line.line(), { key: "Enter" });

  expect(line.value()).toBe("projects/notemap/");
});

/** The surface's own route takes `⌘/ctrl+⏎`, so the line leaves the press unclaimed. */
test("mod-enter is left to the surface", async () => {
  servingTree();
  const line = draw("projects/no");

  await screen.findByText("notemap/");
  const press = new KeyboardEvent("keydown", {
    key: "Enter",
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  });
  line.line().dispatchEvent(press);

  expect(press.defaultPrevented).toBe(false);
  expect(line.value()).toBe("projects/no");
});

test("says an answer was cut short rather than pretending it was whole", async () => {
  serving(() => answered([folder("a", "a")], true));
  draw();

  expect(await screen.findByText("more than this shows")).toBeDefined();
});

/** The trail survives: a folder being typed does not exist, and that is not a refusal. */
test("keeps the levels that answered when a deeper scope is not there yet", async () => {
  servingTree();
  draw("projects/nope/");

  await screen.findByText("kontradiktion/");

  expect(screen.getByText("journal/")).toBeDefined();
  expect(screen.queryByText(/ENOENT/)).toBeNull();
});

test("says a destination that cannot be asked is best effort, not a refusal", async () => {
  serving(() => ({ kind: "unreachable", detail: "the vault is not mounted" }));
  draw();

  await settled();
  const said = (await screen.findByText("best effort")).closest("p");
  expect(said?.textContent?.replace(/\s+/g, " ").trim()).toBe(
    "unreachable best effort",
  );
  // The detail is kept where a hover reaches it rather than spent on a line.
  expect(said?.getAttribute("title")).toBe("the vault is not mounted");
  expect(screen.queryByRole("alert")).toBeNull();
});

test("says so plainly where the kind offers nothing to browse", async () => {
  serving(() => ({ kind: "not-offered" }));
  draw();

  expect(await screen.findByText("not offered")).toBeDefined();
});

test("still holds a typed path nothing ever listed", async () => {
  serving(() => answered([]));
  const line = draw();

  await settled();
  await line.type("brand-new/folder.md");

  expect(line.value()).toBe("brand-new/folder.md");
});

const servingFolder = (entries: readonly Entry[]) =>
  serving((scope) =>
    scope === undefined ? answered(entries) : { kind: "not-offered" },
  );

test("draws a name the folder does not hold as a note to be made", async () => {
  servingFolder([file("decisions.md", "decisions.md")]);
  draw("picker.md", SAID);

  expect(await screen.findByText("+ picker.md")).toBeDefined();
  expect(screen.queryByText("append here")).toBeNull();
});

test("marks a name it does hold as the note appended to", async () => {
  servingFolder([file("decisions.md", "decisions.md")]);
  draw("decisions.md", SAID);

  const marked = await screen.findByText("append here");
  expect(
    marked.closest('[role="option"]')?.textContent?.replace(/\s+/g, " ").trim(),
  ).toBe("decisions.md append here");
});

/** In the tree, where they will be, rather than named off beside the word. */
test("draws the folders it will make under the deepest one that is there", async () => {
  servingFolder([]);
  draw("drafts/deep/picker.md", SAID);

  expect(await screen.findByText("+ drafts/")).toBeDefined();
  expect(screen.getByText("+ deep/")).toBeDefined();
  expect(screen.getByText("+ picker.md")).toBeDefined();

  const made = screen.getByText("+ drafts/").closest('[role="option"]');
  expect(made?.getAttribute("aria-disabled")).toBe("true");
});

test("draws the note itself under the folder that already holds it", async () => {
  servingFolder([folder("drafts", "drafts")]);
  draw("picker.md", SAID);

  expect(await screen.findByText("+ picker.md")).toBeDefined();
});

/** In the tree, where the note lands, rather than beside the word it is not. */
test("shows the name a blank leaf would get rather than a gap", async () => {
  servingFolder([]);
  draw("", SAID);

  expect(await screen.findByText("+ picker-needs-a-trail.md")).toBeDefined();
});

/**
 * Drawn after the whole tree, the tail sat under whatever root folder was drawn
 * last — which said the note was going somewhere nobody typed.
 */
test("draws what it will make inside the folder that will hold it", async () => {
  serving((scope) =>
    scope === undefined
      ? answered([folder("projects", "projects"), folder("reading", "reading")])
      : scope === "projects"
        ? answered([])
        : { kind: "unreachable", detail: `${scope}: ENOENT` },
  );
  draw("projects/drafts/picker.md", SAID);

  await screen.findByText("+ drafts/");
  const drawn = [...screen.getByRole("listbox").children].map((row) =>
    row.textContent?.trim(),
  );

  expect(drawn).toEqual(["projects/", "+ drafts/", "+ picker.md", "reading/"]);
});

test("mod-shift-enter writes the free name beside one that is taken, and routes nothing", async () => {
  servingFolder([file("decisions.md", "decisions.md")]);
  const line = draw("decisions.md", SAID);

  await screen.findByText("append here");
  const press = new KeyboardEvent("keydown", {
    key: "Enter",
    shiftKey: true,
    ctrlKey: true,
    bubbles: true,
    cancelable: true,
  });
  line.line().dispatchEvent(press);

  expect(line.value()).toBe("decisions-1.md");
  expect(press.defaultPrevented).toBe(true);
});

/** Nothing is taken, so there is no free name to write: it completes as `⏎` does. */
test("mod-shift-enter completes where nothing is taken", async () => {
  servingFolder([file("decisions.md", "decisions.md")]);
  const line = draw("deci", SAID);

  await screen.findByText("decisions.md");
  await fireEvent.keyDown(line.line(), {
    key: "Enter",
    shiftKey: true,
    metaKey: true,
  });

  expect(line.value()).toBe("decisions.md");
});

test("draws no word at all where the destination could not be asked", async () => {
  serving(() => ({ kind: "unreachable", detail: "the vault is not mounted" }));
  draw("picker.md", SAID);

  await screen.findByText("best effort");
  expect(screen.queryByText("create")).toBeNull();
  expect(screen.queryByText("append")).toBeNull();
});

test("offers the best remembered place as a greyed continuation", async () => {
  serving(
    () => answered([folder("projects", "projects")]),
    [used("projects/notemap/notes/", 41)],
  );
  draw("pro");

  await vi.waitFor(() => {
    expect(screen.getByText("jects/notemap/notes/")).toBeDefined();
  });
});

/** Two keys, never one: `⇥` completes a segment and `→` takes the whole thing. */
test("the right arrow takes the whole continuation and tab does not", async () => {
  serving(
    () => answered([folder("projects", "projects")]),
    [used("projects/notemap/notes/", 41)],
  );
  const line = draw("pro");

  await screen.findByText("projects/");
  await vi.waitFor(() => {
    expect(screen.getByText("jects/notemap/notes/")).toBeDefined();
  });

  line.line().setSelectionRange(3, 3);
  await fireEvent.keyDown(line.line(), { key: "Tab" });
  expect(line.value()).toBe("projects/");
});

test("the right arrow takes it whole", async () => {
  serving(
    () => answered([folder("projects", "projects")]),
    [used("projects/notemap/notes/", 41)],
  );
  const line = draw("pro");

  await vi.waitFor(() => {
    expect(screen.getByText("jects/notemap/notes/")).toBeDefined();
  });

  line.line().setSelectionRange(3, 3);
  await fireEvent.keyDown(line.line(), { key: "ArrowRight" });

  expect(line.value()).toBe("projects/notemap/notes/");
});

/**
 * `gone` is drawn nowhere any more, the flag being kept for exactly one thing:
 * a discrepancy has to be looked at, so it is never the thing taken without
 * reading.
 */
test("a gone place is never the greyed continuation", async () => {
  serving(
    () =>
      answered([folder("dossiers", "dossiers"), folder("journal", "journal")]),
    [used("drafts/", 12)],
  );
  const line = draw("d");

  await screen.findByText("dossiers/");
  expect(document.querySelector("[data-ghost]")).toBeNull();

  line.line().setSelectionRange(1, 1);
  await fireEvent.keyDown(line.line(), { key: "ArrowRight" });
  expect(line.value()).toBe("d");
});

/** The pool holds these and the pool is reachable whenever the composer is open. */
test("still completes remembered places against an unreachable destination", async () => {
  serving(
    () => ({ kind: "unreachable", detail: "the vault is not mounted" }),
    [used("projects/notemap/notes/", 41)],
  );
  const line = draw("pro");

  await vi.waitFor(() => {
    expect(screen.getByText("jects/notemap/notes/")).toBeDefined();
  });

  await fireEvent.keyDown(line.line(), { key: "ArrowRight" });
  expect(line.value()).toBe("projects/notemap/notes/");
});

/** The record is still made and the delivery deferred, which is what best effort means. */
test("an unreachable destination leaves the line typed and the tree empty", async () => {
  serving(() => ({ kind: "unreachable", detail: "the vault is not mounted" }));
  const line = draw("projects/notemap/decisions.md", SAID);

  await screen.findByText("best effort");

  expect(line.line().value).toBe("projects/notemap/decisions.md");
  expect(
    screen
      .getByRole("listbox", { name: "places" })
      .querySelectorAll('[role="option"]'),
  ).toHaveLength(0);
});

test("a kind that offers nothing draws the same plain typed path", async () => {
  serving(() => ({ kind: "not-offered" }));
  const line = draw("drafts/picker.md", SAID);

  await screen.findByText("not offered");

  expect(line.line().value).toBe("drafts/picker.md");
  expect(screen.queryByText("create")).toBeNull();
  expect(
    screen
      .getByRole("listbox", { name: "places" })
      .querySelectorAll('[role="option"]'),
  ).toHaveLength(0);
});

/**
 * A level per segment is a request per segment, asked again on every keystroke
 * that changes the path. What was true a moment ago fills that wait.
 */
test("draws the tree it was told last time while it asks again", async () => {
  servingTree();
  draw();
  await screen.findByText("projects/");
  cleanup();

  // Second time round nothing ever answers, and the tree is drawn anyway.
  serving(() => new Promise<never>(() => {}) as never);
  draw();

  expect(await screen.findByText("projects/")).toBeDefined();
});

test("stands the asking mark in the tree's place until the first answer, and not over a tree", async () => {
  let answer!: (response: Response) => void;
  pool((request) =>
    routeOf(request).endsWith("/candidates")
      ? new Promise<Response>((resolve) => (answer = resolve))
      : json(200, { truncated: false, places: [] }),
  );
  draw();

  const places = screen.getByRole("listbox", { name: "places" });
  await vi.waitFor(() => {
    expect(asked().some((route) => route.endsWith("/candidates"))).toBe(true);
  });
  expect(places.querySelector("[data-asking]")).not.toBeNull();

  answer(json(200, answered(TREE[""]!)));
  await screen.findByText("journal/");
  expect(places.querySelector("[data-asking]")).toBeNull();
});

test("shift-enter alone is enter", async () => {
  servingFolder([file("decisions.md", "decisions.md")]);
  const line = draw("deci", SAID);

  await screen.findByText("decisions.md");
  await fireEvent.keyDown(line.line(), { key: "Enter", shiftKey: true });

  expect(line.value()).toBe("decisions.md");
});

/** Levels are held by depth, so a sibling's answer would otherwise be drawn as this folder's. */
test("going to a sibling folder drops the first one's contents until the sibling answers", async () => {
  let answer: ((response: Response) => void) | undefined;
  pool((request) => {
    const route = routeOf(request);
    const scope = new URL(request.url).searchParams.get("scope");
    if (!route.endsWith("/candidates")) {
      return json(200, { truncated: false, places: [] });
    }
    if (scope === null) {
      return json(
        200,
        answered([
          folder("drawings", "drawings"),
          folder("letters", "letters"),
        ]),
      );
    }
    if (scope === "drawings") {
      return json(200, answered([folder("ink", "drawings/ink")]));
    }
    return new Promise<Response>((resolve) => (answer = resolve));
  });
  const line = draw("drawings/");
  await screen.findByText("ink/");

  await line.type("letters/");

  expect(screen.queryByText("ink/")).toBeNull();
  expect(screen.getByRole("option", { name: "letters/" })).toBeDefined();

  await vi.waitFor(() => expect(answer).toBeDefined());
  answer?.(json(200, answered([folder("from home", "letters/from home")])));
  expect(await screen.findByText("from home/")).toBeDefined();
});

test("offers a note's place only folders and notes, never a picture beside them", async () => {
  serving((scope) =>
    answered(
      scope === "projects/notemap"
        ? [
            file("readme.md", "projects/notemap/readme.md"),
            file("pixel.png", "projects/notemap/pixel.png"),
          ]
        : (TREE[scope ?? ""] ?? []),
    ),
  );
  draw("projects/notemap/", { text: "a thought" });

  await screen.findByText("readme.md");
  expect(screen.queryByText("pixel.png")).toBeNull();
});

test("names the folders along the line, each a way back up to it", async () => {
  servingTree();
  const line = draw("projects/notemap/readme.md");

  const along = await screen.findByRole("navigation", {
    name: "Folders along where",
  });
  await fireEvent.click(
    [...along.querySelectorAll("button")].find(
      (one) => one.textContent === "projects",
    )!,
  );
  expect(line.value()).toBe("projects/");

  await fireEvent.click(along.querySelectorAll("button")[0]!);
  expect(line.value()).toBe("");
  expect(
    screen.queryByRole("navigation", { name: "Folders along where" }),
  ).toBeNull();
});

test("clears the line with its ×, which only a line holding something has", async () => {
  servingTree();
  const line = draw("projects/notemap/");
  await screen.findByText("notes/");

  await fireEvent.click(screen.getByRole("button", { name: "Clear where" }));

  expect(line.value()).toBe("");
  expect(screen.queryByRole("button", { name: "Clear where" })).toBeNull();
});

/** Drawn once, the value never handed back: what a press does to the caret is all that is watched. */
async function tapped(name: string) {
  servingTree();
  const changed = vi.fn();
  render(PathLine, {
    props: {
      destination: VAULT,
      capability: "create-or-append",
      field: "path",
      label: "where",
      value: "",
      places: [],
      onchange: changed,
    } as never,
  });
  const entry = await screen.findByText(name);
  (screen.getByRole("combobox") as HTMLInputElement).blur();

  await fireEvent.pointerDown(window);
  await fireEvent.mouseDown(entry);
  await fireEvent.click(entry);
  expect(changed).toHaveBeenCalledWith(name);
  return screen.getByRole("combobox");
}

test("on a phone a folder tapped is gone into without raising the keyboard", async () => {
  viewport(390);
  const line = await tapped("projects/");

  expect(document.activeElement).not.toBe(line);
  viewport(1024);
});

test("when wide a folder clicked is gone into with the caret in the line", async () => {
  const line = await tapped("projects/");

  expect(document.activeElement).toBe(line);
});
