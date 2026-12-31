/** Driving the form as a person at a keyboard does: whatever has the focus gets the press. */
import { fireEvent, waitFor } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect } from "vitest";

/** What the browser clicks when `⏎` lands on it, which jsdom does not. */
const CLICKED = ["BUTTON", "A"];

export async function press(
  key: string,
  { mod = false, shift = false, repeat = false } = {},
): Promise<void> {
  const target = document.activeElement ?? document.body;
  const going = await fireEvent.keyDown(target, {
    key,
    ctrlKey: mod,
    shiftKey: shift,
    repeat,
  });
  if (going && key === "Enter" && !mod && CLICKED.includes(target.tagName)) {
    await fireEvent.click(target);
  }
  await tick();
}

/** Typed into the line that has the caret. */
export async function type(value: string): Promise<void> {
  const field = document.activeElement;
  if (!(
    field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement
  )) {
    throw new Error(`no line has the caret, ${String(field?.tagName)} does`);
  }
  await fireEvent.input(field, { target: { value } });
}

/** The question open now, by its label, and whether the caret is in its line. */
export function opened(): string | undefined {
  const box = document.querySelector("[data-open]");
  return box?.getAttribute("aria-label") ?? undefined;
}

export const caret = (): boolean =>
  document.activeElement instanceof HTMLInputElement;

/** Where a person stands: the stop holding the focus. */
export const standsOn = (): string | undefined =>
  document.activeElement?.closest<HTMLElement>("[data-stop]")?.dataset["stop"];

/** The rows of the open question, and the one `⏎` takes. */
export const rows = (): readonly string[] =>
  [...document.querySelectorAll('[role="option"]')].map(
    (one) => one.querySelector("span:not([aria-hidden])")?.textContent ?? "",
  );
export const marked = (): string | undefined =>
  document
    .querySelector('[data-walk="on"] span:not([aria-hidden])')
    ?.textContent?.trim();

export const asks = (question: string): Promise<void> =>
  waitFor(() => expect(opened()).toBe(question));

export const offers = (row: string): Promise<void> =>
  waitFor(() => expect(rows()).toContain(row));

export const marks = (row: string): Promise<void> =>
  waitFor(() => expect(marked()).toBe(row));

/** The locked questions, label then answer. */
export const locked = (): readonly string[] =>
  [...document.querySelectorAll("button[data-stop]")].map((one) =>
    [...one.querySelectorAll("span")]
      .map((part) => part.textContent?.trim())
      .join(": "),
  );

export const stands = (stop: string): Promise<void> =>
  waitFor(() => expect(standsOn()).toBe(stop));
