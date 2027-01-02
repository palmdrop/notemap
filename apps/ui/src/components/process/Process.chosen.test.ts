/** The form under keys chosen in settings. */
import { expect, test, vi } from "vitest";

import { client } from "$testing/pool";

import {
  asks,
  caret,
  marked,
  marks,
  offers,
  press,
  stands,
} from "./form/form.fixture";
import { sent, toThe, vault } from "./form/vault.fixture";
import { draw } from "./process.fixture";

vi.mock("$app/navigation", () => import("./app.fixture"));
vi.mock("$app/paths", () => import("./app.fixture"));
vi.mock("$app/state", () => import("./app.fixture"));

/** At the place of a route into the vault, in the keys, under these. */
async function under(keys: Record<string, string | null>): Promise<void> {
  vault({ keys });
  await client.settings.load();
  draw();
  await toThe();
  await asks("place");
  await offers("projects/");
  await press("Escape");
}

test("the walk, the steps and taking a row follow the keys chosen for them", async () => {
  await under({
    down: "s",
    up: "w",
    "step-in": "D",
    "step-back": "A",
    select: "x",
    search: ".",
  });
  await press("s");
  await marks("todo.md");
  await press("j");
  expect(marked()).toBe("todo.md");
  await press("w");
  await marks("projects/");
  await press("D");
  await marks("projects/a-note.md");
  await press("A");
  await marks("projects/");
  await press(".");
  expect(caret()).toBe(true);
  await press("Escape");
  await press("s");
  await press("x");
  await asks("under");
});

test("one with its key taken away answers to none", async () => {
  await under({ "step-in": null });
  await press("l");
  expect(marked()).toBe("projects/");
  await press("ArrowRight");
  await marks("projects/a-note.md");
});

test("a key the form walks by is the command's it was chosen for, and no longer the walk's", async () => {
  await under({ "step-back": "arrowdown" });
  await press("ArrowRight");
  await marks("projects/a-note.md");
  await press("ArrowDown");
  await marks("projects/");
  expect(marked()).toBe("projects/");
});

test("mod+⏎ routes whatever is chosen", async () => {
  await under({ commit: "x", select: null });
  await press("j");
  await press("Enter", { mod: true });
  await vi.waitFor(() => expect(sent()).toHaveLength(1));
  await stands("state");
});
