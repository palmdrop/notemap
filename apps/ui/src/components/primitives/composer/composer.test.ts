import { render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import WalkedFixture from "./Walked.fixture.svelte";

function row(props: { on?: boolean; along?: boolean; held?: boolean }) {
  render(WalkedFixture, { ...props, ontake: vi.fn() });
  return screen.getByRole("option", { name: "a row" });
}

test("a row walked onto is the selected one, and carries no colour", () => {
  const walked = row({ on: true, along: true });

  expect(walked.dataset["walk"]).toBe("on");
  expect(walked.getAttribute("aria-selected")).toBe("true");
  expect([...walked.classList].some((one) => one.startsWith("text-"))).toBe(
    false,
  );
});

test("a row on the trail is drawn so without being selected", () => {
  const along = row({ along: true });

  expect(along.dataset["walk"]).toBe("along");
  expect(along.getAttribute("aria-selected")).toBe("false");
});

test("a held row is held whether or not the walk is on it", () => {
  const held = row({ on: true, held: true });

  expect(held.hasAttribute("data-held")).toBe(true);
  expect(held.dataset["walk"]).toBe("on");
});

test("a plain row is neither walked nor held", () => {
  const plain = row({});

  expect(plain.hasAttribute("data-held")).toBe(false);
  expect(plain.hasAttribute("data-walk")).toBe(false);
});
