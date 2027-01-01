import { afterEach, beforeEach, onTestFinished, vi } from "vitest";
import { cleanup, createEvent, fireEvent } from "@testing-library/svelte";
import { arriving } from "$lib/list/arrival";
import { forgetEverything } from "$lib/destinations/candidate-cache";
import { chordFor } from "$lib/command/binding.svelte";
import { dispatch } from "$lib/command/dispatch";
import { published } from "$lib/command/stack.svelte";
import { clearDraft } from "$lib/capture/draft";
import { firings } from "$lib/routing/firings.svelte";
import { forgetEveryName } from "$lib/destinations/names.svelte";
import { forgetOutputs } from "$lib/routing/outputs";

// The real one opens IndexedDB, which jsdom does not have, and starts a probe
// nothing closes — and this file reaches it for every test file, through the
// caches it clears.
vi.mock("$lib/client/client", () => import("$testing/pool"));

/**
 * jsdom lays nothing out, so it implements neither scrolling nor a scroll
 * offset. A component that restores a scroll mark still calls both.
 */
function stubScrolling(): void {
  window.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.scrollBy = vi.fn();
  Object.defineProperty(window, "scrollY", { configurable: true, value: 0 });
}

/**
 * Node ships a `localStorage` of its own that is inert without a command-line
 * flag, and it shadows the one jsdom would have given. Stubbed at module scope
 * because a module that reads it as it loads runs before any `beforeEach`.
 */
function stubStorage(): void {
  const held = new Map<string, string>();

  const storage: Storage = {
    get length() {
      return held.size;
    },
    key: (at) => [...held.keys()][at] ?? null,
    getItem: (key) => held.get(key) ?? null,
    setItem: (key, value) => void held.set(key, String(value)),
    removeItem: (key) => void held.delete(key),
    clear: () => held.clear(),
  };

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: storage,
  });
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: storage,
  });
}

stubStorage();

/**
 * jsdom has `<dialog>` without the methods that open one as a modal. What the
 * shell relies on is the `open` state, the `close` event, and a browser's
 * handing the focus back on close to whatever had it when the dialog opened,
 * unless the dialog is out of the page by then.
 */
function stubDialogs(): void {
  const before = new WeakMap<HTMLDialogElement, Element | null>();
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    before.set(this, document.activeElement);
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    const had = before.get(this);
    if (this.isConnected && had instanceof HTMLElement) had.focus();
    this.dispatchEvent(new Event("close"));
  };
}

stubDialogs();

/**
 * What the browser hands a secure context, which jsdom has none of, for one
 * test. Hands back the writer, to be asked what it was given.
 */
export function clipboard(
  writeText: (text: string) => Promise<void> = vi.fn(() => Promise.resolve()),
): typeof writeText {
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText },
  });
  onTestFinished(() => {
    Reflect.deleteProperty(navigator, "clipboard");
  });
  return writeText;
}

/** Nothing is ever laid out here, so nothing ever resizes either. */
function stubResizing(): void {
  window.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

/**
 * What a clamped element would report if the browser had laid it out: how tall
 * its content is against how tall it is allowed to be, and one line's height.
 */
export function overflowing(content: number, box: number, line: number): void {
  for (const [name, value] of [
    ["scrollHeight", content],
    ["clientHeight", box],
  ] as const) {
    Object.defineProperty(HTMLElement.prototype, name, {
      configurable: true,
      value,
    });
  }

  const measured = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation(
    (element, pseudo) =>
      new Proxy(measured(element, pseudo), {
        get: (held, key) =>
          key === "lineHeight" ? `${line}px` : Reflect.get(held, key),
      }) as CSSStyleDeclaration,
  );
}

/** `window.innerWidth`, which jsdom fixes at 1024 and lays out nothing to change. */
export function viewport(width: number): void {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    value: width,
  });
  window.dispatchEvent(new Event("resize"));
}

/** A finger still on an element after `drag`, going on at the drag's own pace. */
export type Dragging = {
  move(x: number): Promise<void>;
  lift(): Promise<void>;
  cancel(): Promise<void>;
};

/**
 * A finger drawn across an element through `xs`, `every` ms apart. Events
 * fired back to back would be a finger moving faster than any can, which a
 * row reads as a flick: a gesture in a test takes as long as it says. Each
 * event carries its own time, so no clock is faked and none turned back.
 * Held, with `lift: false`, what it answers goes on from where it stopped.
 */
export async function drag(
  element: Element,
  xs: readonly number[],
  { every = 300, lift = true }: { every?: number; lift?: boolean } = {},
): Promise<Dragging> {
  let at = 0;
  let x = xs[0] ?? 0;
  const fire = async (
    kind: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
  ) => {
    const event = createEvent[kind](element, {
      pointerType: "touch",
      clientX: x,
    });
    Object.defineProperty(event, "timeStamp", { value: at });
    await fireEvent(element, event);
  };
  const dragging: Dragging = {
    async move(to) {
      at += every;
      x = to;
      await fire("pointerMove");
    },
    lift: () => fire("pointerUp"),
    cancel: () => fire("pointerCancel"),
  };

  await fire("pointerDown");
  for (const to of xs.slice(1)) await dragging.move(to);
  if (lift) await dragging.lift();
  return dragging;
}

/** What the browser says about reachability, which jsdom fixes at `true`. */
export function online(yes: boolean): void {
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: yes,
  });
  window.dispatchEvent(new Event(yes ? "online" : "offline"));
}

/**
 * The listener the layout is, for a test that renders a surface without it.
 * Only what a command runs: one that goes somewhere is a `goto` the layout
 * makes, and where it leads is `commandsFor`'s to answer rather than a key's.
 * Called at the top of a file whose surface has a keyboard, so a file whose
 * fields press their own keys is left alone.
 */
export function keyboard(): void {
  const on = (event: KeyboardEvent): void => {
    const found = dispatch(event, published(), chordFor);
    if (found !== undefined && "run" in found) void found.run();
  };

  beforeEach(() => window.addEventListener("keydown", on));
  afterEach(() => window.removeEventListener("keydown", on));
}

/** Whether the page is being looked at, which jsdom fixes at visible. */
export function looking(yes: boolean): void {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    value: yes ? "visible" : "hidden",
  });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(async () => {
  stubScrolling();
  stubResizing();
  online(true);
  looking(true);
  viewport(1024);
  sessionStorage.clear();
  localStorage.clear();
  // Held for the life of a page, which in a suite is the life of the run: one
  // case's channels would otherwise be drawn under the next one's destination.
  // Both caches, since clearing the store behind one does not empty the map
  // this process already read out of it.
  forgetEverything();
  forgetEveryName();
  (await import("$lib/destinations/described.svelte")).forgetDescriptions();
  forgetOutputs();
  clearDraft();
  firings.clear();
  arriving("enter");
  delete document.documentElement.dataset["theme"];
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
