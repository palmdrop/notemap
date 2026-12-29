import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { resizes } from "./resizes";

type Observer = {
  readonly heard: (entries: { target: Element }[]) => void;
  readonly watching: Set<Element>;
  connected: boolean;
};
let observers: Observer[] = [];

beforeEach(() => {
  observers = [];
  vi.stubGlobal(
    "ResizeObserver",
    class {
      #observer: Observer;
      constructor(heard: Observer["heard"]) {
        this.#observer = { heard, watching: new Set(), connected: true };
        observers.push(this.#observer);
      }
      observe(target: Element) {
        this.#observer.watching.add(target);
      }
      unobserve(target: Element) {
        this.#observer.watching.delete(target);
      }
      disconnect() {
        this.#observer.watching.clear();
        this.#observer.connected = false;
      }
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

test("hears every element that changed together in one call, each with what it was watched with", () => {
  const heard = vi.fn();
  const watch = resizes<string>(heard);
  const one = document.createElement("div");
  const two = document.createElement("div");
  const stray = document.createElement("div");
  watch(one, "one");
  watch(two, "two");

  observers[0]?.heard([{ target: one }, { target: stray }, { target: two }]);

  expect(observers).toHaveLength(1);
  expect(heard).toHaveBeenCalledOnce();
  const [changed] = heard.mock.calls[0] as [{ held: string }[]];
  expect(changed.map((each) => each.held)).toEqual(["one", "two"]);
});

test("lets the observer go once nothing is watched, and makes another for the next", () => {
  const watch = resizes(() => undefined);
  const one = watch(document.createElement("div"), undefined);
  const two = watch(document.createElement("div"), undefined);

  one();
  one();
  expect(observers[0]?.connected).toBe(true);
  two();
  expect(observers[0]?.connected).toBe(false);

  watch(document.createElement("div"), undefined);
  expect(observers).toHaveLength(2);
  expect(observers[1]?.connected).toBe(true);
});
