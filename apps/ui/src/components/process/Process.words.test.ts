import { fireEvent, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";
import { tick } from "svelte";
import { asked as sentTo, json, routeOf } from "@notemap/client/testing";
import { viewport } from "$testing/dom";
import { asked, client, pool, sent } from "$testing/pool";
import {
  VAULT,
  BOARD,
  describes,
  APPEND,
  aDestination,
  serving,
  draw,
  choose,
  described,
  held,
  commit,
  drawAbout,
} from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

test("draws the capture in the head", async () => {
  serving();

  draw();

  expect(await screen.findByText("a note")).toBeDefined();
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

/** The label and what it holds, since the modal's own chrome says the capture too. */
/** The head draws the words this delivery carries; `edit` opens them in place. */
const head = () => screen.getByText(/a note/, { selector: "div" });

test("the head draws the capture, read-only until edit", async () => {
  serving();

  draw();

  expect(head()).toBeTruthy();
  expect(screen.queryByLabelText("words")).toBeNull();
  expect(screen.getByRole("button", { name: "Edit" })).toBeDefined();
});

test("edit opens the capture's words in a box, and routing sends what was typed", async () => {
  serving();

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
  serving();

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
  serving({
    destinations: [aDestination(), aDestination({ id: BOARD, name: "Board" })],
  });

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
  const transport = serving({ description: describes(APPEND) });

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
  serving();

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
  serving();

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
  serving();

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
  serving({ description: describes(APPEND) });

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
