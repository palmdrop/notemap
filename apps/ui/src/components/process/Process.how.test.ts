import { fireEvent, screen, within } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { asked } from "$testing/pool";
import {
  describes,
  CREATE,
  CREATE_WITH_ENUM,
  CREATE_WITH_SWITCHES,
  APPEND,
  aDestination,
  serving,
  servingBrowsable,
  servingVault,
  draw,
  choose,
  held,
  commit,
  drawAbout,
  routed,
  section,
  servingHeadings,
  onPhone,
  toCheck,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

onPhone();

/** One capability that asks for nothing: taking the destination is the whole decision. */
test("a capability that asks for nothing is one choice away from routed", async () => {
  serving({ description: describes(APPEND) });

  draw();
  await choose(/Vault/);

  await toCheck();
  const commit = screen.getByRole("button", { name: "Route" });
  await vi.waitFor(() => {
    expect(held(commit)).toBe(false);
  });

  await fireEvent.click(commit);
  await vi.waitFor(() => {
    expect(asked()).toContain("POST /v1/items/one/route");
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
  const transport = serving({ description: describes(CREATE_WITH_SWITCHES) });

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
  serving({
    destinations: [aDestination({ settings: { frontmatter: "full" } })],
    description: describes(CREATE_WITH_SWITCHES),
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
  const transport = serving({ description: describes(CREATE_WITH_ENUM) });

  draw();
  await choose(/Vault/);

  await fireEvent.input(await screen.findByLabelText("directory"), {
    target: { value: "inbox" },
  });
  for (const one of taken) await choose(one);
  await commit();

  return transport;
}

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

/** More than one and it is asked, its capabilities being its own to pick among. */
test("a kind that draws the browser chooses among two", async () => {
  serving({
    destinations: [aDestination({ kind: "kanban" })],
    description: describes(CREATE, APPEND),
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
