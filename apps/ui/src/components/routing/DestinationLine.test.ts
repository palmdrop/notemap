import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test, vi } from "vitest";

import DestinationLine from "./DestinationLine.svelte";

const DESTINATIONS = [
  { id: "a", name: "and-so" },
  { id: "b", name: "and so" },
  { id: "c", name: "elsewhere" },
];

function line() {
  const ontake = vi.fn();
  const ontyped = vi.fn();
  render(DestinationLine, {
    destinations: DESTINATIONS,
    ontake,
    ontyped,
    focus: false,
  });
  const input = screen.getByRole("combobox") as HTMLInputElement;
  return { input, ontake, ontyped };
}

const typed = (input: HTMLElement, value: string) =>
  fireEvent.input(input, { target: { value } });
const pressed = (input: HTMLElement, key: string) =>
  fireEvent.keyDown(input, { key });

test("tab takes the one name that matches", async () => {
  const { input, ontake } = line();
  await typed(input, "else");
  await pressed(input, "Tab");
  expect(ontake).toHaveBeenCalledWith("c");
});

test("tab turns the line through every match and back to what was typed, the bands narrowed by it", async () => {
  const { input, ontake, ontyped } = line();
  await typed(input, "andso");

  await pressed(input, "Tab");
  expect(input.value).toBe("and-so");
  await pressed(input, "Tab");
  expect(input.value).toBe("and so");
  expect(ontyped).toHaveBeenLastCalledWith("andso");
  await pressed(input, "Tab");
  expect(input.value).toBe("andso");
  await pressed(input, "Tab");
  expect(input.value).toBe("and-so");
  expect(ontake).not.toHaveBeenCalled();
});

test("enter takes the name tab wrote", async () => {
  const { input, ontake } = line();
  await typed(input, "andso");
  await pressed(input, "Tab");
  await pressed(input, "Tab");
  await pressed(input, "Enter");
  expect(ontake).toHaveBeenCalledWith("b");
});

test("typing after tab narrows by what is typed again", async () => {
  const { input, ontyped } = line();
  await typed(input, "andso");
  await pressed(input, "Tab");
  await typed(input, "and-s");
  expect(ontyped).toHaveBeenLastCalledWith("and-s");
});

test("tab on an empty line leaves the line", async () => {
  const { input } = line();
  expect(await pressed(input, "Tab")).toBe(true);
});
