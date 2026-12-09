import { afterEach, expect, test, vi } from "vitest";

import {
  DOUBLE_TAP,
  doubled,
  forgetSecondTap,
  pickable,
  secondTap,
  spendPress,
  unselecting,
} from "./pick";

afterEach(() => {
  vi.restoreAllMocks();
});

/** What the browser hands a handler, of which only two fields are read here. */
function click(detail: number, target: Element = document.body): MouseEvent {
  return { detail, target } as unknown as MouseEvent;
}

/** A selection holding a word, which is what a double click on prose leaves. */
function selected(collapsed: boolean) {
  vi.spyOn(window, "getSelection").mockReturnValue({
    isCollapsed: collapsed,
  } as Selection);
}

test("opens on the first click of a gesture and on no other", () => {
  const open = vi.fn();
  const pick = pickable(open);

  pick(click(1));
  expect(open).toHaveBeenCalledTimes(1);

  // The second of a double is on its way somewhere and is not a toggle.
  pick(click(2));
  pick(click(3));
  expect(open).toHaveBeenCalledTimes(1);
});

test("leaves a click on a control to the control", () => {
  const open = vi.fn();
  const button = document.createElement("button");

  pickable(open)(click(1, button));

  expect(open).not.toHaveBeenCalled();
});

/** A chooser's offer takes on `mousedown`, and the click after it is still its own. */
test("leaves a click on an offered option to the chooser", () => {
  const open = vi.fn();
  const option = document.createElement("div");
  option.setAttribute("role", "option");

  pickable(open)(click(1, option));

  expect(open).not.toHaveBeenCalled();
});

/** A tag sheet opened from a row is drawn over everything, though it sits inside the row. */
test("leaves a click or a double inside a sheet to the sheet", () => {
  selected(true);
  const open = vi.fn();
  const sheet = document.createElement("dialog");
  const veil = document.createElement("div");
  sheet.append(veil);

  pickable(open)(click(1, veil));
  doubled(open)(click(2, veil));

  expect(open).not.toHaveBeenCalled();
});

test("goes on a double the browser spent on nothing", () => {
  selected(true);
  const go = vi.fn();

  doubled(go)(click(2));

  expect(go).toHaveBeenCalledTimes(1);
});

/**
 * Double clicking a word in a capture is how a person takes it, and the row
 * leaving under a selection just made is not what they asked for.
 */
test("stays where a double click selected a word", () => {
  selected(false);
  const go = vi.fn();

  doubled(go)(click(2));

  expect(go).not.toHaveBeenCalled();
});

/** A press already spent on a take ends in a click that reaches nothing, and only that one. */
test("swallows the click a spent press ends in, and no later one", async () => {
  const heard = vi.fn();
  document.body.addEventListener("click", heard);

  spendPress();
  document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(heard).not.toHaveBeenCalled();

  await new Promise((done) => setTimeout(done));
  document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(heard).toHaveBeenCalledTimes(1);

  // Let go outside the page, the press sends no release; the next press forgets it.
  spendPress();
  document.body.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
  document.body.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
  document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  expect(heard).toHaveBeenCalledTimes(2);

  document.body.removeEventListener("click", heard);
});

test("a press with shift held selects no text, except in a field", () => {
  const press = (target: HTMLElement) => {
    const event = new MouseEvent("mousedown", {
      shiftKey: true,
      cancelable: true,
      bubbles: true,
    });
    target.addEventListener("mousedown", unselecting, { once: true });
    target.dispatchEvent(event);
    return event.defaultPrevented;
  };

  expect(press(document.createElement("div"))).toBe(true);
  expect(press(document.createElement("button"))).toBe(true);
  expect(press(document.createElement("input"))).toBe(false);
});

test("a click close behind a tap that left is the double's, and one later is the page's", () => {
  vi.useFakeTimers();
  try {
    const double = vi.fn();
    const page = vi.fn();
    document.body.addEventListener("click", page);

    secondTap(double);
    vi.advanceTimersByTime(DOUBLE_TAP - 1);
    document.body.click();
    expect(double).toHaveBeenCalledTimes(1);
    expect(page).not.toHaveBeenCalled();

    document.body.click();
    expect(double).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenCalledTimes(1);

    secondTap(double);
    vi.advanceTimersByTime(DOUBLE_TAP);
    document.body.click();
    expect(double).toHaveBeenCalledTimes(1);
    expect(page).toHaveBeenCalledTimes(2);

    document.body.removeEventListener("click", page);
  } finally {
    vi.useRealTimers();
    forgetSecondTap();
  }
});
