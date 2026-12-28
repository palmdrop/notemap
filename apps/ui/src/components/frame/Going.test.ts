import { render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test, vi } from "vitest";

import { begin } from "$lib/frame/under-way.svelte";
import Going from "./Going.svelte";

const moving = vi.hoisted(() => ({ to: null as unknown }));

vi.mock("$app/state", () => ({
  navigating: moving,
}));

test("draws a line along the top while a page is under way", () => {
  moving.to = { url: new URL("http://localhost/feed") };

  render(Going);

  expect(
    screen.getByRole("progressbar", { name: "Opening the page" }),
  ).toBeDefined();
});

test("draws nothing once the page is there", () => {
  moving.to = null;

  render(Going);

  expect(screen.queryByRole("progressbar")).toBeNull();
});

test("draws the line while a change a move asked for is under way, and not after", async () => {
  moving.to = null;
  render(Going);

  const done = begin();
  await tick();
  expect(screen.getByRole("progressbar")).toBeDefined();

  done();
  await tick();
  expect(screen.queryByRole("progressbar")).toBeNull();
});
