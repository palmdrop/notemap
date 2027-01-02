/** A key held down in the form, which the browser says over and over. */
import { waitFor } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import { asked, client } from "$testing/pool";

import {
  asks,
  caret,
  marks,
  offers,
  opened,
  press,
  stands,
  type,
} from "./form/form.fixture";
import { sent, toThe, vault } from "./form/vault.fixture";
import { draw } from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

const MOD = { mod: true };

/** The same key again, and then long enough for whatever it did to show. */
async function goesOn(key: string, how: { mod?: boolean } = {}) {
  for (let again = 0; again < 3; again += 1) {
    await press(key, { ...how, repeat: true });
  }
  await new Promise((resolve) => setTimeout(resolve, 20));
}

async function atNewFolder(): Promise<void> {
  vault();
  draw();
  await toThe();
  await asks("place");
  await offers("projects/");
  await type("porjects/list");
  await marks("porjects/list.md");
}

test("⌘/ctrl+⏎ held stops at the folder that is not there, and a second press routes", async () => {
  await atNewFolder();
  await press("Enter", MOD);
  await asks("new folder");
  await goesOn("Enter", MOD);
  expect(opened()).toBe("new folder");
  expect(sent()).toHaveLength(0);
  await press("Enter", MOD);
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
});

test.each(["Enter", "Tab"])(
  "%s held in a line answers that question alone",
  async (key) => {
    await atNewFolder();
    await type("todo.md");
    await marks("todo.md");
    await press(key);
    await asks("under");
    await offers("Next");
    await goesOn(key);
    expect(opened()).toBe("under");
  },
);

test("⏎ held does not press the Route it came down to", async () => {
  await atNewFolder();
  await press("Enter");
  await asks("new folder");
  await press("Enter");
  await stands("send");
  await goesOn("Enter");
  expect(sent()).toHaveLength(0);
});

test("a key chosen for taking a row is one press too, and a letter in a line", async () => {
  vault({ keys: { select: "x" } });
  await client.settings.load();
  draw();
  await toThe();
  await asks("place");
  await offers("todo.md");
  await press("Escape");
  await press("j");
  await press("x");
  await asks("under");
  await offers("Next");
  await press("Escape");
  await goesOn("x");
  expect(opened()).toBe("under");
});

test("⌘/ctrl+⏎ held on the tag line takes the tag and does not route", async () => {
  await atNewFolder();
  await type("todo.md");
  await marks("todo.md");
  await press("Enter");
  await asks("under");
  await offers("Next");
  await press("Enter");
  await stands("send");
  await press("t");
  await waitFor(() => expect(caret()).toBe(true));
  await type("idea");
  await press("Enter", MOD);
  await vi.waitFor(() => expect(asked()).toContain("POST /v1/items/one/tag"));
  await goesOn("Enter", MOD);
  expect(sent()).toHaveLength(0);
});

test("⏎ held in the words goes on making lines", async () => {
  await atNewFolder();
  await press("Escape");
  await press("e");
  await waitFor(() =>
    expect(document.activeElement).toBeInstanceOf(HTMLTextAreaElement),
  );
  const again = new KeyboardEvent("keydown", {
    key: "Enter",
    repeat: true,
    bubbles: true,
    cancelable: true,
  });
  document.activeElement?.dispatchEvent(again);
  expect(again.defaultPrevented).toBe(false);
});
