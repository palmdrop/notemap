import { afterEach, beforeEach, expect, test } from "vitest";

import { modal, topModal } from "./modal";

let field: HTMLTextAreaElement;
let other: HTMLInputElement;
let dialog: HTMLDialogElement;

function caret(of: HTMLTextAreaElement): readonly unknown[] {
  return [of.selectionStart, of.selectionEnd, of.selectionDirection];
}

beforeEach(() => {
  field = document.createElement("textarea");
  field.value = "one two three";
  other = document.createElement("input");
  dialog = document.createElement("dialog");
  dialog.append(document.createElement("input"));
  document.body.append(field, other, dialog);
  field.focus();
  field.setSelectionRange(4, 7, "backward");
});

afterEach(() => document.body.replaceChildren());

/** Opened as it is drawn, with the field's caret lost to the line inside, as Chromium loses it. */
function open(): () => void {
  const gone = modal((it) => it.querySelector("input"))(dialog);
  expect(document.activeElement).toBe(dialog.querySelector("input"));
  field.setSelectionRange(0, 0);
  return gone;
}

test("a dialog taken out of the page while open gives its field the focus and the caret", () => {
  const gone = open();
  dialog.remove();
  gone();

  expect(document.activeElement).toBe(field);
  expect(caret(field)).toEqual([4, 7, "backward"]);
});

test("a dialog closed in the page gives the caret back with the focus", () => {
  const gone = open();
  dialog.close();

  expect(document.activeElement).toBe(field);
  expect(caret(field)).toEqual([4, 7, "backward"]);
  gone();
});

test("a selection changed since the dialog closed stays as it is once the dialog goes", () => {
  const gone = open();
  dialog.close();
  field.setSelectionRange(1, 2);
  dialog.remove();
  gone();
  field.blur();
  field.focus();

  expect(caret(field).slice(0, 2)).toEqual([1, 2]);
});

test("a field left since the dialog closed is not gone back into", () => {
  const gone = open();
  dialog.close();
  field.blur();
  dialog.remove();
  gone();

  expect(document.activeElement).toBe(document.body);
});

test("a dialog has gone once it is out of the page and the focus is back", async () => {
  const gone = open();
  let after: Element | null | undefined;
  const waited = topModal()?.gone.then(() => (after = document.activeElement));
  await Promise.resolve();
  expect(after).toBeUndefined();

  dialog.remove();
  gone();
  await waited;
  expect(after).toBe(field);
  expect(topModal()).toBeUndefined();
});

test("a field that has taken the focus keeps it, and nothing is put back later", () => {
  const gone = open();
  dialog.remove();
  other.focus();
  gone();
  expect(document.activeElement).toBe(other);

  field.setSelectionRange(1, 2);
  field.focus();
  expect(caret(field).slice(0, 2)).toEqual([1, 2]);
});

const pageHeld = () => document.documentElement.hasAttribute("data-behind");

test("the page is held until the last dialog has gone, one taken out of the page while open included", () => {
  const second = document.createElement("dialog");
  document.body.append(second);
  expect(pageHeld()).toBe(false);

  const gone = open();
  const secondGone = modal(() => undefined)(second);
  expect(pageHeld()).toBe(true);

  dialog.remove();
  gone();
  expect(pageHeld()).toBe(true);

  second.close();
  secondGone();
  expect(pageHeld()).toBe(false);
});
