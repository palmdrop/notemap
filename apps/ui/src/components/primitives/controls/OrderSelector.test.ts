import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import OrderSelector from "./OrderSelector.svelte";

test("the order selector reports which end the reader wants to start from", async () => {
  const chose = vi.fn();
  render(OrderSelector, { order: "oldest-first", onchoose: chose });

  const oldest = screen.getByRole("radio", { name: "Oldest first" });
  expect(oldest.getAttribute("aria-checked")).toBe("true");

  await fireEvent.click(screen.getByRole("radio", { name: "Newest first" }));
  expect(chose).toHaveBeenCalledWith("newest-first", "capture");
});

test("offers the feed the key as well as the end", async () => {
  const chose = vi.fn();
  render(OrderSelector, {
    order: "newest-first",
    by: "processed",
    keyed: true,
    onchoose: chose,
  });

  expect(
    screen
      .getByRole("radio", { name: "When processed" })
      .getAttribute("aria-checked"),
  ).toBe("true");

  await fireEvent.click(screen.getByRole("radio", { name: "Oldest first" }));
  expect(chose).toHaveBeenCalledWith("oldest-first", "processed");

  await fireEvent.click(screen.getByRole("radio", { name: "When captured" }));
  expect(chose).toHaveBeenCalledWith("newest-first", "capture");
});
