import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, onTestFinished, test, vi } from "vitest";

import TagSet from "./TagSet.svelte";
import { viewport } from "$testing/dom";
import type { Ask } from "$lib/templates/asked";

function tagSet(
  props: Partial<{
    names: readonly string[];
    offered: readonly string[];
    fires: (name: string) => string | undefined;
    held: (name: string) => boolean;
    addable: boolean;
    field: boolean;
    ask: (name: string) => Promise<Ask | undefined> | undefined;
    askAhead: () => void;
  }> = {},
) {
  const added = vi.fn();
  const removed = vi.fn();
  const { container } = render(TagSet, {
    names: [],
    offered: [],
    ...props,
    onadd: added,
    onremove: removed,
  });
  return { added, removed, container };
}

const opened = async () => {
  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  return screen.getByRole("combobox", { name: "Add a tag" });
};

const typed = (line: HTMLElement, value: string) =>
  fireEvent.input(line, { target: { value } });

const pressed = (line: HTMLElement, key: string) =>
  fireEvent.keyDown(line, { key });

/** A row's words as a screen reader has them, without what is drawn for the eye alone. */
const options = () =>
  screen.queryAllByRole("option").map((one) => {
    const read = one.cloneNode(true) as HTMLElement;
    for (const hidden of read.querySelectorAll("[aria-hidden='true']")) {
      hidden.remove();
    }
    return read.textContent?.replace(/\s+/g, " ").trim();
  });

test("a tag typed is taken on enter, trimmed, and an empty line takes nothing", async () => {
  const { added } = tagSet();

  const line = await opened();
  await typed(line, "  design  ");
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("design");

  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("combobox")).toBeNull();
});

/** The line, still the one the caret was in, with nothing in it and nothing marked. */
function ready(line: HTMLElement) {
  expect(screen.getByRole("combobox", { name: "Add a tag" })).toBe(line);
  expect(document.activeElement).toBe(line);
  expect((line as HTMLInputElement).value).toBe("");
  expect(screen.queryByRole("option", { selected: true })).toBeNull();
}

test("a tag taken leaves the line open and emptied with the caret in it, for the next", async () => {
  const added = vi.fn();
  const drawn = {
    offered: ["reading", "recipe", "design"],
    onadd: added,
    onremove: vi.fn(),
  };
  const { rerender } = render(TagSet, { ...drawn, names: [] });

  const line = await opened();
  await vi.waitFor(() => expect(document.activeElement).toBe(line));
  await typed(line, "rea");
  await pressed(line, "Enter");
  ready(line);

  await rerender({ ...drawn, names: ["reading"] });
  ready(line);
  expect(options()).toEqual(["recipe", "design"]);

  await typed(line, "fresh");
  await pressed(line, "Enter");
  await fireEvent.mouseDown(screen.getByRole("option", { name: "design" }));
  ready(line);
  expect(added.mock.calls).toEqual([["reading"], ["fresh"], ["design"]]);
});

test("a tag walked to from an empty line leaves nothing marked, though it stays offered", async () => {
  const { added } = tagSet({ offered: ["reading", "recipe"] });

  const line = await opened();
  line.focus();
  await pressed(line, "ArrowDown");
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledTimes(1);
  ready(line);
});

test("mod-enter on an empty line puts it away and goes on, and with something to take takes it", async () => {
  const { added } = tagSet({ offered: ["reading", "recipe"] });
  const committed = (line: HTMLElement) =>
    fireEvent.keyDown(line, { key: "Enter", ctrlKey: true });

  let line = await opened();
  line.focus();
  await typed(line, "rec");
  // `fireEvent` answers whether the press was left for the surface.
  expect(await committed(line)).toBe(false);
  expect(added).toHaveBeenLastCalledWith("recipe");
  ready(line);

  await pressed(line, "ArrowDown");
  expect(await committed(line)).toBe(false);
  expect(added).toHaveBeenLastCalledWith("reading");

  expect(await committed(line)).toBe(true);
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(added).toHaveBeenCalledTimes(2);

  line = await opened();
  await pressed(line, "Enter");
  expect(screen.queryByRole("combobox")).toBeNull();
});

test("as a field, mod-enter on an empty line stays the field's", async () => {
  tagSet({ field: true });
  const line = screen.getByRole("combobox", { name: "Add a tag" });
  expect(await fireEvent.keyDown(line, { key: "Enter", ctrlKey: true })).toBe(
    false,
  );
});

test("a name already carried adds nothing, and leaves the line emptied for the next", async () => {
  const { added } = tagSet({ names: ["reading"], offered: ["reading"] });

  const line = await opened();
  line.focus();
  await typed(line, "reading");
  await pressed(line, "Enter");
  expect(added).not.toHaveBeenCalled();
  ready(line);
});

test("the tags read again while the next is typed leave the mark on the row walked to", async () => {
  const added = vi.fn();
  const drawn = { names: [], onadd: added, onremove: vi.fn() };
  const { rerender } = render(TagSet, {
    ...drawn,
    offered: ["reading", "recipe", "research"],
  });

  const line = await opened();
  await typed(line, "re");
  await pressed(line, "ArrowDown");
  await rerender({
    ...drawn,
    offered: ["design", "research", "recipe", "reading"],
  });
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("recipe");
});

test("the first row, walked back to, keeps the mark as the tags are read again", async () => {
  const added = vi.fn();
  const drawn = { names: [], onadd: added, onremove: vi.fn() };
  const { rerender } = render(TagSet, {
    ...drawn,
    offered: ["a-reading", "a-recipe"],
  });

  const line = await opened();
  await typed(line, "re");
  await pressed(line, "ArrowDown");
  await pressed(line, "ArrowUp");
  await rerender({ ...drawn, offered: ["a-reading", "a-recipe", "research"] });
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("a-reading");
});

test("a row the offer moves under a still pointer is not marked, and one the pointer moves to is", async () => {
  tagSet({ offered: ["reading", "recipe"] });

  await opened();
  await fireEvent.mouseDown(screen.getByRole("option", { name: "reading" }), {
    screenX: 40,
  });
  const beneath = screen.getByRole("option", { name: "recipe" });
  await fireEvent.mouseOver(beneath, { screenX: 40 });
  await fireEvent.mouseEnter(beneath, { screenX: 40 });
  await fireEvent.mouseMove(beneath, { screenX: 40 });
  expect(screen.queryByRole("option", { selected: true })).toBeNull();

  await fireEvent.mouseMove(beneath, { screenX: 41 });
  expect(screen.getByRole("option", { selected: true }).textContent).toContain(
    "recipe",
  );
});

test("the offer is drawn beneath the line, minus what the item carries, narrowed as it is typed", async () => {
  tagSet({
    names: ["seedling"],
    offered: ["reading", "recipe", "seedling"],
  });

  expect(screen.queryByRole("listbox")).toBeNull();

  const line = await opened();
  expect(options()).toEqual(["reading", "recipe"]);

  await typed(line, "rec");
  // `recipe` matches, and the last row is how a name no offer holds is made —
  // drawn even where something else matched, since nothing offered is `rec`.
  expect(options()).toEqual(["recipe", "+ rec"]);
});

/** A name sharing only the letters typed is offered, never taken in place of what was typed. */
test("a fresh name goes ahead of what only holds its letters, and enter takes it", async () => {
  const { added } = tagSet({ offered: ["chart", "cathedral"] });

  const line = await opened();
  await typed(line, "cat");
  expect(options()).toEqual(["cathedral", "+ cat", "chart"]);

  await typed(line, "crt");
  expect(options()).toEqual(["+ crt", "chart"]);
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("crt");
});

/** The pool reads its tags again as classification drains, which must not move a row under the pointer. */
test("keeps the order it opened with while open, and takes the new one once closed", async () => {
  const { rerender } = render(TagSet, {
    names: [],
    offered: ["reading", "recipe", "seedling"],
    onadd: vi.fn(),
    onremove: vi.fn(),
  });

  const line = await opened();
  await rerender({ offered: ["seedling", "design", "reading", "recipe"] });
  expect(options()).toEqual(["reading", "recipe", "seedling", "design"]);

  await fireEvent.blur(line);
  await opened();
  expect(options()).toEqual(["seedling", "design", "reading", "recipe"]);
});

/** A tag that files the item is not read among the others. */
test("an empty line offers trigger tags apart beneath the rest, and typing mixes them back by match", async () => {
  const many = Array.from({ length: 10 }, (_, at) => `tag-${String(at)}`);
  const { container } = render(TagSet, {
    names: [],
    offered: ["route/research", ...many, "route/journal"],
    fires: (name: string) =>
      name.startsWith("route/") ? name.slice("route/".length) : undefined,
    onadd: vi.fn(),
    onremove: vi.fn(),
  });

  const line = await opened();
  const rule = () =>
    container.querySelector("[role='listbox'] > [aria-hidden='true']");
  expect(options()).toEqual([
    ...many.slice(0, 8),
    "route/research, routes to research",
    "route/journal, routes to journal",
  ]);
  expect(rule()?.nextElementSibling?.getAttribute("role")).toBe("option");
  expect(rule()?.previousElementSibling?.textContent).toContain("tag-7");

  await typed(line, "r");
  expect(rule()).toBeNull();
  expect(options()[0]).toBe("route/research, routes to research");

  // The walk passes the rule as though it were not there.
  await typed(line, "");
  for (let step = 0; step < 9; step++) await pressed(line, "ArrowDown");
  expect(screen.getByRole("option", { selected: true }).textContent).toContain(
    "route/research",
  );
});

test("an offered tag is taken by pressing its row, and the line never blurs first", async () => {
  const { added } = tagSet({ offered: ["reading"] });

  await opened();
  const row = screen.getByRole("option", { name: "reading" });
  // `fireEvent` answers whether the default went through, and here it must not.
  expect(await fireEvent.mouseDown(row)).toBe(false);

  expect(added).toHaveBeenCalledWith("reading");
});

const marked = () =>
  screen.getByRole("option", { selected: true }).getAttribute("id");

test("tab completes what is typed, then turns the line through what still matches", async () => {
  const { added } = tagSet({ offered: ["reading", "reasoning", "seedling"] });

  const line = (await opened()) as HTMLInputElement;
  await typed(line, "r");

  await pressed(line, "Tab");
  expect(line.value).toBe("rea");
  // The first match is marked as soon as the line holds it, completion or not.
  expect(
    screen
      .getByRole("option", { name: "reading" })
      .getAttribute("aria-selected"),
  ).toBe("true");

  // Nothing left to complete: the very next press writes the marked name, no dead press between.
  await pressed(line, "Tab");
  expect(line.value).toBe("reading");
  await pressed(line, "Tab");
  expect(line.value).toBe("reasoning");
  expect(
    screen
      .getByRole("option", { name: "reasoning" })
      .getAttribute("aria-selected"),
  ).toBe("true");

  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("reasoning");
});

test("tab turns the line through every near name and back to what was typed, the offer kept", async () => {
  const { added } = tagSet({ offered: ["and-so", "and so"] });

  const line = (await opened()) as HTMLInputElement;
  await typed(line, "andso");
  expect(options()).toEqual(["and-so", "and so", "+ andso"]);

  await pressed(line, "Tab");
  expect(line.value).toBe("and-so");
  await pressed(line, "Tab");
  expect(line.value).toBe("and so");
  expect(options()).toEqual(["and-so", "and so", "+ andso"]);
  const second = marked();
  await pressed(line, "Tab");
  expect(line.value).toBe("andso");
  expect(marked()).not.toBe(second);
  await pressed(line, "Tab");
  expect(line.value).toBe("and-so");

  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("and-so");
});

test("typing after tab narrows by what is typed again", async () => {
  const { added } = tagSet({ offered: ["and-so", "and so", "and-sour"] });

  const line = (await opened()) as HTMLInputElement;
  await typed(line, "andso");
  await pressed(line, "Tab");
  expect(line.value).toBe("and-so");
  await typed(line, "and-sou");
  expect(options()).toEqual(["and-sour", "+ and-sou"]);

  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("and-sour");
});

test("nothing is marked while the line is empty, so a reflex enter tags nothing", async () => {
  const { added } = tagSet({ offered: ["reading", "seedling"] });

  const line = await opened();
  expect(screen.queryByRole("option", { selected: true })).toBeNull();
  await pressed(line, "Enter");

  expect(added).not.toHaveBeenCalled();
  expect(screen.queryByRole("combobox")).toBeNull();
});

test("the first arrow from an empty line lands on the first row, not on a dead press", async () => {
  const { added } = tagSet({ offered: ["reading", "seedling"] });

  const line = await opened();
  await pressed(line, "ArrowDown");
  await pressed(line, "ArrowDown");
  await pressed(line, "Enter");

  expect(added).toHaveBeenCalledWith("seedling");
});

test("each walk brings the walked row into view, past the top and back round", async () => {
  tagSet({ offered: ["reading", "recipe", "seedling"] });
  const scrolled = vi.mocked(Element.prototype.scrollIntoView);

  const line = await opened();
  for (const [key, landed] of [
    ["ArrowDown", "reading"],
    ["ArrowDown", "recipe"],
    ["ArrowDown", "seedling"],
    ["ArrowDown", "reading"],
    ["ArrowUp", "seedling"],
  ] as const) {
    scrolled.mockClear();
    await pressed(line, key);
    await vi.waitFor(() => {
      expect(scrolled.mock.contexts.at(-1)).toBe(
        screen.getByRole("option", { name: landed }),
      );
    });
    expect(scrolled).toHaveBeenLastCalledWith({ block: "nearest" });
  }
});

test("turning the line through the offer brings each row it marks into view", async () => {
  tagSet({ offered: ["reading", "recipe", "seedling"] });
  const scrolled = vi.mocked(Element.prototype.scrollIntoView);

  const line = await opened();
  for (let press = 0; press < 3; press++) {
    scrolled.mockClear();
    await pressed(line, "Tab");
    await vi.waitFor(() => {
      expect(scrolled.mock.contexts.at(-1)).toBe(
        screen.getByRole("option", { selected: true }),
      );
    });
  }
});

/** The bug this replaces: `⏎` used to create what was typed over the match it drew. */
test("enter takes the marked match rather than creating what was typed over it", async () => {
  const { added } = tagSet({ offered: ["quote", "question"] });

  const line = await opened();
  await typed(line, "qu");
  await pressed(line, "Enter");

  expect(added).toHaveBeenCalledWith("quote");
});

test("tab with nothing typed walks the offer from the top", async () => {
  const { added } = tagSet({ offered: ["reading", "seedling"] });

  const line = await opened();
  await pressed(line, "Tab");
  await pressed(line, "Enter");

  expect(added).toHaveBeenCalledWith("reading");
});

test("the arrows walk the offer both ways, wrapping", async () => {
  const { added } = tagSet({ offered: ["reading", "seedling"] });

  const line = await opened();
  await pressed(line, "ArrowUp");
  expect(
    screen
      .getByRole("option", { name: "seedling" })
      .getAttribute("aria-selected"),
  ).toBe("true");

  await pressed(line, "ArrowDown");
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("reading");
});

test("escape and leaving the line put it away and take nothing", async () => {
  const { added } = tagSet({ offered: ["reading"] });

  let line = await opened();
  await typed(line, "rea");
  await pressed(line, "Escape");
  expect(screen.queryByRole("combobox")).toBeNull();

  line = await opened();
  await typed(line, "rea");
  await fireEvent.blur(line);
  expect(screen.queryByRole("combobox")).toBeNull();

  expect(added).not.toHaveBeenCalled();
});

test("a carried tag is marked #, and the mark is no part of its name", () => {
  const { container } = tagSet({ names: ["design"] });

  const word = container.querySelector("[data-tag='design'] > span")!;
  expect(word.textContent?.trim()).toBe("#design");
});

test("where tags can be changed each carries its ×, and pressing it takes the tag off", async () => {
  const { removed } = tagSet({ names: ["design", "notemap"] });

  await fireEvent.click(screen.getByRole("button", { name: "remove notemap" }));
  expect(removed).toHaveBeenCalledWith("notemap");
  expect(screen.getByRole("button", { name: "remove design" })).toBeDefined();
});

test("where tags cannot be changed they are words, with no ×", () => {
  tagSet({ names: ["design"], addable: false });

  expect(screen.queryByRole("button", { name: "remove design" })).toBeNull();
  expect(screen.queryByRole("button", { name: "design" })).toBeNull();
});

/** The `+` wraps where the line would, so opening the line moves nothing. */
test("the + holds the place the line opens into", async () => {
  tagSet({ names: ["design"] });
  const plus = screen.getByRole("button", { name: "Add a tag" });
  const place = plus.parentElement!.parentElement!;
  expect(place.classList.contains("min-w-tag-line")).toBe(true);

  await fireEvent.click(plus);

  expect(place.contains(screen.getByRole("combobox"))).toBe(true);
});

test("a trigger tag that filed the item is inert, not a control", async () => {
  tagSet({
    names: ["route/research"],
    fires: (name) => (name.startsWith("route/") ? name.slice(6) : undefined),
    held: (name) => name === "route/research",
  });

  const tag = screen.getByText("research");
  expect(tag.tagName).toBe("SPAN");
  expect(tag.closest("[title]")?.getAttribute("title")).toBe(
    "filed the item — cancel the routing to take it off",
  );
  expect(screen.queryByRole("button", { name: /research/ })).toBeNull();
});

/** The pointer marks a row the same way `↑↓` does, without moving the caret. */
test("the pointer marks a row it moves over, and the walk goes on from there", async () => {
  const { added } = tagSet({ offered: ["reading", "seedling", "writing"] });

  const line = await opened();
  await fireEvent.mouseEnter(screen.getByRole("option", { name: "seedling" }));
  await pressed(line, "ArrowDown");
  await pressed(line, "Enter");

  expect(added).toHaveBeenCalledWith("writing");
});

test("a trigger tag is marked with the template it applies, carried or offered", async () => {
  tagSet({
    names: ["route/research"],
    offered: ["route/reading"],
    fires: (name) => (name.startsWith("route/") ? name.slice(6) : undefined),
  });

  expect(screen.getByText("route/research, routes to research")).toBeDefined();

  await opened();
  expect(
    screen.getByRole("option", { name: "route/reading, routes to reading" }),
  ).toBeDefined();
});

test("a tag set that cannot be added to still holds the +'s place, unreachable", () => {
  const { container } = render(TagSet, {
    names: ["one"],
    offered: [],
    addable: false,
    onadd: vi.fn(),
    onremove: vi.fn(),
  });

  expect(screen.queryByRole("button", { name: "Add a tag" })).toBeNull();
  const held = [...container.querySelectorAll("button")].find(
    (button) => button.textContent?.replace(/\s+/g, " ").trim() === "+ tag",
  );
  expect(held?.getAttribute("aria-hidden")).toBe("true");
  expect(held?.getAttribute("tabindex")).toBe("-1");
  expect((held as HTMLButtonElement).disabled).toBe(true);
});

/** The offer narrows at typing speed; its panel turns toward each new height from where it stands. */
test("the offer's panel grows and shrinks with the narrowing, from the height it stood at", async () => {
  tagSet({ offered: ["reading", "travel", "design"] });
  const line = await opened();
  const list = screen.getByRole("listbox", {
    name: "Tags in use",
  }).parentElement!;

  const tall = () => list.querySelectorAll("[role='option']").length * 20;
  Object.defineProperty(list, "offsetHeight", { get: tall });
  list.getBoundingClientRect = () => ({ height: tall() }) as DOMRect;
  const animate = vi.fn(() => ({
    cancel: () => undefined,
    finished: new Promise<void>(() => undefined),
  }));
  Object.assign(list, { animate, getAnimations: () => [] });
  document.documentElement.style.setProperty("--duration-short", "150ms");

  try {
    await typed(line, "rea");

    const [frames] = animate.mock.calls.at(-1) as unknown as [
      { height: string }[],
    ];
    expect(frames.map((frame) => frame.height)).toEqual(["60px", "40px"]);
  } finally {
    document.documentElement.style.removeProperty("--duration-short");
  }
});

test("an offer under a line hangs out of what holds it, and a field's, standing in the flow, does not", async () => {
  tagSet({ offered: ["reading"] });
  await opened();
  expect(
    screen
      .getByRole("listbox", { name: "Tags in use" })
      .closest("[data-hangs]"),
  ).not.toBeNull();
  cleanup();

  tagSet({ field: true, offered: ["reading"] });
  expect(
    screen
      .getByRole("listbox", { name: "Tags in use" })
      .closest("[data-hangs]"),
  ).toBeNull();
});

test("an offer on its way out hangs no longer, so what changes after grows the row", async () => {
  // jsdom animates nothing: an outro whose wait is over begins, and never ends.
  Object.defineProperty(Element.prototype, "animate", {
    configurable: true,
    value: (_: unknown, timing: { duration: number }) => {
      const animation = {
        onfinish: null as (() => void) | null,
        cancel() {},
        finished: new Promise<void>(() => undefined),
      };
      if (timing.duration === 0) queueMicrotask(() => animation.onfinish?.());
      return animation;
    },
  });
  document.documentElement.style.setProperty("--duration-short", "150ms");
  onTestFinished(() => {
    document.documentElement.style.removeProperty("--duration-short");
    Reflect.deleteProperty(Element.prototype, "animate");
  });
  tagSet({ offered: ["reading"] });

  const line = await opened();
  const offer = screen
    .getByRole("listbox", { name: "Tags in use" })
    .closest(".offer")!;
  expect(offer.hasAttribute("data-hangs")).toBe(true);

  await pressed(line, "Escape");
  await tick();

  expect(offer.isConnected).toBe(true);
  expect(offer.hasAttribute("data-hangs")).toBe(false);
});

/**
 * The browser keeps the offer under the line as the line moves, so nothing
 * here measures it: the line's place is named, and the offer is placed
 * against it. The place outlives the line, which is gone the moment it
 * closes while the offer is still sliding shut beneath it.
 */
test("as a field, the line stands over the tags and stays, its offer with it, and takes one tag after another", async () => {
  const { added, container } = tagSet({
    field: true,
    names: ["home"],
    offered: ["reading", "research"],
  });

  const line = screen.getByRole("combobox", { name: "Add a tag" });
  const chip = container.querySelector("[data-tag='home']")!;
  expect(
    line.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(options()).toEqual(["reading", "research"]);

  await typed(line, "rea");
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("reading");
  expect(screen.getByRole("combobox", { name: "Add a tag" })).toBe(line);
  expect((line as HTMLInputElement).value).toBe("");

  await fireEvent.blur(line);
  expect(screen.getByRole("listbox", { name: "Tags in use" })).toBeDefined();
});

test("as a field, the tags stand between the line and its offer", () => {
  const { container } = tagSet({
    field: true,
    names: ["home"],
    offered: ["reading"],
  });

  const line = screen.getByRole("combobox", { name: "Add a tag" });
  const chip = container.querySelector("[data-tag='home']")!;
  const offer = screen.getByRole("listbox", { name: "Tags in use" });
  expect(
    line.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  expect(
    chip.compareDocumentPosition(offer) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
});

test("as a field, a tag taken is scrolled along the row into view, and only that one", async () => {
  const along = vi.spyOn(Element.prototype, "scrollBy");
  const boxed = vi
    .spyOn(Element.prototype, "getBoundingClientRect")
    .mockImplementation(function (this: Element) {
      const [left, right] =
        this.getAttribute("data-tag") === "reading" ? [400, 460] : [0, 390];
      return { left, right } as DOMRect;
    });
  const props = {
    offered: ["reading"],
    field: true,
    onadd: () => {},
    onremove: () => {},
  };
  const { rerender } = render(TagSet, { ...props, names: ["home"] });

  await rerender({ ...props, names: ["home", "reading"] });
  await rerender({ ...props, names: ["reading", "home"] });
  await vi.waitFor(() => expect(along).toHaveBeenCalledTimes(1));
  expect(along.mock.calls[0]![0]).toMatchObject({ left: 70 });
  boxed.mockRestore();
  along.mockRestore();
});

test("as a field, a press on a tag keeps the caret in the line", async () => {
  tagSet({ field: true, names: ["home"] });

  expect(
    await fireEvent.mouseDown(
      screen.getByRole("button", { name: "remove home" }),
    ),
  ).toBe(false);
});

test("as a field, esc on an empty line is left to what holds it", async () => {
  tagSet({ field: true });
  const line = screen.getByRole("combobox", { name: "Add a tag" });
  const outside = vi.fn();
  document.addEventListener("keydown", outside);

  await typed(line, "re");
  // A sheet's dialog closes on the key's default, not on hearing it.
  expect(await pressed(line, "Escape")).toBe(false);
  expect((line as HTMLInputElement).value).toBe("");
  expect(outside).not.toHaveBeenCalled();

  expect(await pressed(line, "Escape")).toBe(true);
  expect(outside).toHaveBeenCalledTimes(1);
  document.removeEventListener("keydown", outside);
});

test("the offer hangs from the line's place, which outlives the line", async () => {
  tagSet({ offered: ["reading", "research", "design"] });
  const line = await opened();
  await typed(line, "re");

  const offer = screen.getByRole("listbox", {
    name: "Tags in use",
  }).parentElement!.parentElement!;
  const place = line.parentElement!;
  const named = /anchor-name:\s*(--[\w-]+)/.exec(
    place.getAttribute("style") ?? "",
  )?.[1];

  expect(named).toBeDefined();
  expect(offer.getAttribute("style")).toContain(`position-anchor: ${named}`);
  expect(offer.classList.contains("offer")).toBe(true);

  await fireEvent.keyDown(line, { key: "Escape" });
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(place.isConnected).toBe(true);
  expect(place.getAttribute("style")).toContain(`anchor-name: ${named}`);
});

test("on a phone the + opens a sheet, its line taking what is typed, one tag after another until Done", async () => {
  viewport(390);
  const { added } = tagSet({ offered: ["reading", "recipe"] });

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));

  const sheet = screen.getByRole("dialog", { name: "tags" });
  const line = within(sheet).getByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  await typed(line, "rec");
  await pressed(line, "Enter");
  expect(added).toHaveBeenCalledWith("recipe");
  expect(screen.getByRole("dialog", { name: "tags" })).toBeDefined();
  expect((line as HTMLInputElement).value).toBe("");

  await fireEvent.click(within(sheet).getByRole("button", { name: "Done" }));
  expect(screen.queryByRole("dialog", { name: "tags" })).toBeNull();
  viewport(1024);
});

test("on a phone, with the keyboard up, the tag sheet's Done stands in its head and its foot gives way", async () => {
  viewport(390);
  tagSet({ offered: ["reading"] });

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const sheet = screen.getByRole("dialog", { name: "tags" });
  const line = within(sheet).getByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  expect(within(sheet).queryByRole("toolbar")).toBeNull();
  const done = within(sheet).getByRole("button", { name: "Done" });
  expect(done.closest("header")).not.toBeNull();

  line.blur();
  await vi.waitFor(() =>
    expect(within(sheet).getByRole("toolbar", { name: "Tags" })).toBeDefined(),
  );
  expect(
    within(sheet).getByRole("button", { name: "Done" }).closest("header"),
  ).toBeNull();
  viewport(1024);
});

test("on a phone the tag sheet holds what is carried, each taken off by its ×", async () => {
  viewport(390);
  const { removed } = tagSet({ names: ["seedling"] });

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const sheet = screen.getByRole("dialog", { name: "tags" });
  await fireEvent.click(
    within(sheet).getByRole("button", { name: "remove seedling" }),
  );

  expect(removed).toHaveBeenCalledWith("seedling");
  viewport(1024);
});

test("on a phone, with the keyboard up, the tag sheet's tags are one row, and wrap once it is down", async () => {
  viewport(390);
  tagSet({ names: ["home", "seedling"] });

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const sheet = screen.getByRole("dialog", { name: "tags" });
  const line = within(sheet).getByRole("combobox", { name: "Add a tag" });
  await vi.waitFor(() => expect(document.activeElement).toBe(line));

  const chip = sheet.querySelector("[data-tag='home']")!;
  const row = chip.parentElement!;
  expect(row.classList.contains("flex-nowrap")).toBe(true);
  expect(row.classList.contains("overflow-x-auto")).toBe(true);
  expect(chip.classList.contains("shrink-0")).toBe(true);

  line.blur();
  await vi.waitFor(() =>
    expect(row.classList.contains("flex-wrap")).toBe(true),
  );
  viewport(1024);
});

/** An `ask` the test answers, per tag, when it chooses. */
function asking() {
  const pending = new Map<string, (ask: Ask) => void>();
  const ask = (name: string) =>
    new Promise<Ask | undefined>((settle) => pending.set(name, settle));
  const answer = (name: string, field: string) =>
    pending.get(name)?.({
      template: name,
      steps: [{ field, label: field }],
    });
  return { ask, answer };
}

test("opening the line asks ahead, each time it opens", async () => {
  const askAhead = vi.fn();
  tagSet({ askAhead });

  const line = await opened();
  expect(askAhead).toHaveBeenCalledTimes(1);
  await pressed(line, "Escape");
  await opened();
  expect(askAhead).toHaveBeenCalledTimes(2);
});

test("on a phone, a tag that asks opens its question at once, its field taking what is typed and nothing taken until it asks", async () => {
  viewport(390);
  const { ask, answer } = asking();
  const { added } = tagSet({
    offered: ["route/todo"],
    fires: () => "Todo list",
    ask,
  });

  await fireEvent.click(screen.getByRole("button", { name: "Add a tag" }));
  const sheet = screen.getByRole("dialog", { name: "tags" });
  const line = within(sheet).getByRole("combobox", { name: "Add a tag" });
  await typed(line, "route/todo");
  await pressed(line, "Enter");

  const field = screen.getByRole("combobox", { name: "Todo list" });
  expect(document.activeElement).toBe(field);
  expect((line as HTMLInputElement & { inert: boolean }).inert).toBe(true);

  await typed(field, "Ne");
  for (const key of ["Enter", "Tab", "ArrowDown"]) {
    expect(await pressed(field, key)).toBe(false);
  }
  expect(added).not.toHaveBeenCalled();

  answer("route/todo", "list");
  const asked = await screen.findByRole("combobox", { name: "list" });
  expect(asked).toBe(field);
  expect((asked as HTMLInputElement).value).toBe("Ne");

  await pressed(asked, "Enter");
  expect(added).toHaveBeenCalledWith("route/todo", { list: "Ne" });
  viewport(1024);
});

test("a tag that asks leaves the line ready again after its last answer", async () => {
  const { ask, answer } = asking();
  const { added } = tagSet({ offered: ["route/todo"], ask });

  const line = await opened();
  await typed(line, "route/todo");
  await pressed(line, "Enter");
  answer("route/todo", "list");
  const asked = await screen.findByRole("combobox", { name: "list" });
  await typed(asked, "Next");
  await pressed(asked, "Enter");

  expect(added).toHaveBeenCalledWith("route/todo", { list: "Next" });
  await vi.waitFor(() => ready(line));
});

test("the question put away by its × closes the line, the tag left off", async () => {
  const { ask } = asking();
  const { added } = tagSet({ offered: ["route/todo"], ask });

  const line = await opened();
  await typed(line, "route/todo");
  await pressed(line, "Enter");
  await fireEvent.click(
    screen.getByRole("button", { name: "Leave the tag off" }),
  );

  expect(added).not.toHaveBeenCalled();
  expect(screen.queryByRole("combobox")).toBeNull();
});

test("an answer for a question put away does not reach the one asked after it", async () => {
  const { ask, answer } = asking();
  tagSet({ offered: ["route/a", "route/b"], ask });

  let line = await opened();
  await typed(line, "route/a");
  await pressed(line, "Enter");
  await pressed(screen.getByRole("combobox", { name: "route/a" }), "Escape");

  line = screen.getByRole("combobox", { name: "Add a tag" });
  await typed(line, "route/b");
  await pressed(line, "Enter");
  answer("route/a", "from a");
  await new Promise((settle) => setTimeout(settle, 0));
  expect(screen.queryByRole("combobox", { name: "from a" })).toBeNull();

  answer("route/b", "from b");
  expect(await screen.findByRole("combobox", { name: "from b" })).toBeDefined();
});

test("when wide the + opens the line in place, with no sheet", async () => {
  tagSet({ offered: ["reading"] });

  await opened();

  expect(screen.queryByRole("dialog")).toBeNull();
});
