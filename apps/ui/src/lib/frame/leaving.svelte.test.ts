import { afterEach, expect, test, vi } from "vitest";

import { modal } from "$lib/input/modal";

import { answer, leave, opened, question, unsaved } from "./leaving.svelte";

function anEdit(changed: boolean) {
  return {
    about: "the note",
    changed: () => changed,
    save: vi.fn(async () => true),
    revert: vi.fn(),
    resume: vi.fn(),
  };
}

let closing: (() => void) | undefined;
afterEach(() => closing?.());

/** The system's back gesture reaches here through the layout's `beforeNavigate`, as every way out does. */
test("leaving an edit with changes asks first, and keeping it stays", async () => {
  const edit = anEdit(true);
  closing = opened(edit);
  const then = vi.fn();

  expect(unsaved()).toBe(true);
  leave(then);
  expect(question.about).toBe(edit);
  expect(then).not.toHaveBeenCalled();

  await answer("stay");
  expect(then).not.toHaveBeenCalled();
  expect(edit.resume).toHaveBeenCalled();
});

test("staying waits for the question to be gone, and the focus it gives back asks nothing", async () => {
  const edit = anEdit(true);
  closing = opened(edit);
  const box = document.createElement("textarea");
  const dialog = document.createElement("dialog");
  document.body.append(box, dialog);
  box.focus();
  box.addEventListener("focus", () => leave(vi.fn()));
  leave(vi.fn());
  const gone = modal(() => undefined)(dialog);

  const answered = answer("stay");
  await new Promise((done) => setTimeout(done, 20));
  expect(edit.resume).not.toHaveBeenCalled();

  dialog.remove();
  box.blur();
  gone();
  await answered;
  expect(document.activeElement).toBe(box);
  expect(edit.resume).toHaveBeenCalledOnce();
  expect(question.about).toBeUndefined();
  box.remove();
});

test("losing the changes reverts them and goes on", async () => {
  const edit = anEdit(true);
  closing = opened(edit);
  const then = vi.fn();

  leave(then);
  await answer("revert");
  expect(edit.revert).toHaveBeenCalled();
  expect(then).toHaveBeenCalled();
});

test("an edit with nothing changed is left without asking", () => {
  closing = opened(anEdit(false));
  const then = vi.fn();

  leave(then);
  expect(then).toHaveBeenCalled();
  expect(question.about).toBeUndefined();
});

test("a box over an edit asks about itself alone, and leaving the page asks about both", async () => {
  const under = anEdit(true);
  const box = anEdit(true);
  const closes = [opened(under), opened(box)];
  closing = () => closes.forEach((close) => close());

  const close = vi.fn();
  leave(close, box);
  expect(question.about).toBe(box);
  await answer("stay");

  const then = vi.fn();
  leave(then);
  expect(question.about).toBe(box);
  await answer("revert");
  expect(then).not.toHaveBeenCalled();
  expect(question.about).toBe(under);
  await answer("revert");
  expect(then).toHaveBeenCalledOnce();
});

test("a box with nothing begun closes though the edit under it has changes", () => {
  const closes = [opened(anEdit(true)), opened(anEdit(false))];
  closing = () => closes.forEach((close) => close());
  const box = anEdit(false);
  const close = vi.fn();
  leave(close, box);
  expect(close).toHaveBeenCalledOnce();
  expect(unsaved()).toBe(true);
});
