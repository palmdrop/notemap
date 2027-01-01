import { fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { tick } from "svelte";
import { asked as sentTo, routeOf } from "@notemap/client/testing";
import { online } from "$testing/dom";
import { markInSheet } from "$testing/manual";
import { asked } from "$testing/pool";
import { notices } from "$lib/status/notices.svelte";
import {
  left,
  WHEN,
  VAULT,
  BOARD,
  settled,
  aDestination,
  serving,
  servingVault,
  aCapture,
  draw,
  choose,
  described,
  stayed,
  held,
  commit,
  drawAbout,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** The list is pool state; what one can do is I/O, and only the chosen one pays for it. */
test("describes the destination that was chosen and no other", async () => {
  serving({
    destinations: [aDestination(), aDestination({ id: BOARD, name: "Board" })],
  });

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
  serving();

  draw();
  await choose(/Vault/);

  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  await commit();

  await stayed();
});

test("an unavailable destination stays in the list, says why, and is not routable", async () => {
  serving({
    description: {
      kind: "unusable",
      detail: "nothing here speaks the kanban kind",
    },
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
  serving({
    destinations: [
      aDestination({ retired: true }),
      aDestination({ id: BOARD, name: "Board" }),
    ],
  });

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

const typing = () =>
  screen.getByRole("combobox", { name: "what became of it" });

test("takes a destination by typing enough of its name", async () => {
  serving({
    destinations: [aDestination(), aDestination({ id: BOARD, name: "Board" })],
  });

  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.input(typing(), { target: { value: "vau" } });
  await fireEvent.keyDown(typing(), { key: "Enter" });

  await described();
  expect(asked()).toContain(`GET /v1/destinations/${VAULT}/description`);
});

/** Taking one of several would be a guess, and the line does not guess. */
test("an ambiguous prefix takes nothing", async () => {
  serving({
    destinations: [
      aDestination({ name: "Vault one" }),
      aDestination({ id: BOARD, name: "Vault two" }),
    ],
  });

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
  serving({ destinations: [aDestination({ name: "obsidian vault" })] });

  draw();
  await screen.findByRole("button", { name: /obsidian vault/ });

  await fireEvent.input(typing(), { target: { value: "obsidian v" } });
  await fireEvent.keyDown(typing(), { key: "Tab" });

  await described();
});

test("the destination leaves the line and reads settled in its section", async () => {
  serving();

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
  serving({
    description: {
      kind: "unusable",
      detail: "nothing here speaks the kanban kind",
    },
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
  serving();

  draw();
  await choose(/Vault/);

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

/**
 * The `where` step answers what became of the item, and a configured
 * destination is only the commonest answer. The other two are the shell's own.
 */
test("offers manual and discard below the destinations", async () => {
  serving();
  draw();

  await screen.findByRole("button", { name: /Vault/ });
  await screen.findByRole("button", { name: "Manual" });
  await screen.findByRole("button", { name: "Discard" });
});

test("taking discard archives the item, closes, and offers it back", async () => {
  const transport = serving();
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
  const transport = serving();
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
  const transport = serving();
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
  const transport = serving({
    destinations: [aDestination({ name: "discography" })],
  });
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
  serving();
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

/** The `otherwise` band asks where it went, as the row does, and moves on once marked. */
test("manual asks where it went, marks it, says so with an undo, and advances", async () => {
  const transport = serving();
  draw();

  await choose("Manual");
  expect(left()).toBeUndefined();
  await markInSheet();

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
  const transport = serving();
  online(false);

  draw();

  const vault = await screen.findByRole("button", { name: /Vault/ });
  const manual = await screen.findByRole("button", { name: "Manual" });
  expect((vault as HTMLButtonElement).disabled).toBe(true);
  expect(vault.textContent).toContain("pool out of reach");
  expect(held(manual)).toBe(true);
  expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();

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

/** Nowhere to send it is a refusal, and a refused command has no key either. */
test("⌘⏎ sends nothing while no destination is taken", async () => {
  serving();

  draw();
  await screen.findByRole("button", { name: /Vault/ });

  await fireEvent.keyDown(window, { key: "Enter", metaKey: true });
  await tick();
  expect(asked()).not.toContain("POST /v1/items/one/route");
});
