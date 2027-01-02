import { render } from "@testing-library/svelte";
import { expect, test } from "vitest";

import { chordFor } from "./binding.svelte";
import type { CommandId } from "./catalogue";
import Fixture from "./dialog.fixture.svelte";
import { dispatch, reaches } from "./dispatch";
import { commandOf, published } from "./stack.svelte";

const pressed = (key: string): CommandId | undefined =>
  dispatch(
    new KeyboardEvent("keydown", { key, cancelable: true }),
    published(),
    chordFor,
  )?.id;

test("a dialog's own commands are the only ones live while it is open", () => {
  render(Fixture, { page: "discard", inside: "down" });
  expect(pressed("j")).toBe("down");
  expect(pressed("D")).toBeUndefined();
  // What the header draws is still the page's.
  expect(commandOf("discard")).toBeDefined();
  expect(commandOf("down")).toBeUndefined();
});

test("one that publishes nothing keeps every press", () => {
  render(Fixture, { page: "discard" });
  expect(pressed("D")).toBeUndefined();
});

test("a question asked over it keeps the press from both", () => {
  render(Fixture, { page: "discard", inside: "down" });
  const question = document.body.appendChild(document.createElement("div"));
  question.setAttribute("aria-modal", "true");
  expect(pressed("j")).toBeUndefined();
  expect(pressed("D")).toBeUndefined();
  question.remove();
});

test("says which surface a press reaches", () => {
  render(Fixture, { page: "discard", inside: "down" });
  const reached = published().filter((get) => reaches(get, published()));
  expect(reached.flatMap((get) => get().map((one) => one.id))).toEqual([
    "down",
  ]);
});
