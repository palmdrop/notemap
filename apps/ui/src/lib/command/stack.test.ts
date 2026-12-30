import { render } from "@testing-library/svelte";
import { expect, test } from "vitest";

import { published } from "./stack.svelte";
import Fixture from "./stack.fixture.svelte";
import Nested from "./stack.nested.fixture.svelte";

const ids = () =>
  published().flatMap((get) => get().map((command) => command.id));

test("publishes a layer on mount and drops it on destroy", () => {
  const { unmount } = render(Fixture, { id: "open" });
  expect(ids()).toEqual(["open"]);

  unmount();
  expect(ids()).toEqual([]);
});

/**
 * SvelteKit can hold the outgoing and the incoming page mounted at once, so
 * popping has to find its own layer rather than clobbering whichever one is
 * on top.
 */
test("pops the right layer by identity when two are mounted at once", () => {
  const first = render(Fixture, { id: "open" });
  const second = render(Fixture, { id: "copy" });
  expect(ids()).toEqual(["open", "copy"]);

  first.unmount();
  expect(ids()).toEqual(["copy"]);

  second.unmount();
  expect(ids()).toEqual([]);
});

/**
 * A child mounts before its parent, so mount order alone would put the
 * surface drawn inside underneath the one drawing it.
 */
test("puts a nested surface above the one it is drawn inside", () => {
  render(Nested, { id: "back", inside: "commit" });
  expect(ids()).toEqual(["back", "commit"]);
});

/** A panel over the page answers first, whichever mounted first and however deep the page nests. */
test("a layer published atop outranks one mounted after it", () => {
  const over = render(Fixture, { id: "notices", atop: true });
  const page = render(Fixture, { id: "filter" });

  expect(ids()).toEqual(["filter", "notices"]);

  over.unmount();
  page.unmount();
});
