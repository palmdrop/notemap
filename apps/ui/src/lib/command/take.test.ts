import { afterEach, expect, test, vi } from "vitest";

import { address } from "$testing/address.svelte";

import { commandPalette } from "./command-palette.svelte";
import { take } from "./take";

vi.mock("$app/navigation", () => import("$testing/router"));

afterEach(() => {
  commandPalette.close();
  address.path = "/";
  vi.restoreAllMocks();
});

test("runs what a command does, and goes where one leads", () => {
  const run = vi.fn();
  take({ id: "copy", run });
  expect(run).toHaveBeenCalledTimes(1);

  take({ id: "open", href: "/items/one" });
  expect(address.path).toBe("/items/one");
});

test("does nothing for a refused command, whichever way it was reached", () => {
  const run = vi.fn();
  take({ id: "copy", refusal: "no words", run });
  take({ id: "open", refusal: "not sent yet", href: "/items/one" });

  expect(run).not.toHaveBeenCalled();
  expect(address.path).toBe("/");
});

test("leaves the app for an address with a scheme of its own", () => {
  const opening = vi.spyOn(window, "open").mockReturnValue(null);
  take({ id: "open-destination", href: "obsidian://open?file=a.md" });

  expect(opening).toHaveBeenCalledWith("obsidian://open?file=a.md", "_self");
  expect(address.path).toBe("/");
});

test("opens the command palette on the choices of one that has them", () => {
  const run = vi.fn();
  const choices = [{ key: "dark", label: "Dark", run }];
  take({ id: "theme", refusal: "not now", choices });
  expect(commandPalette.current).toBeUndefined();

  take({ id: "theme", choices });
  expect(commandPalette.current?.step).toBe("theme");
  expect(run).not.toHaveBeenCalled();
});
