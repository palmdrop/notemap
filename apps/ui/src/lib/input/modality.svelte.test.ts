import { expect, test, vi } from "vitest";

import { modality } from "./modality.svelte";

test("says the keys are in use after a key, and not after the pointer", () => {
  expect(modality.keys).toBe(false);

  window.dispatchEvent(new KeyboardEvent("keydown", { key: "j" }));
  expect(modality.keys).toBe(true);

  window.dispatchEvent(new Event("pointerdown"));
  expect(modality.keys).toBe(false);
});

test("a pointer that moves ends the keys, and one the layout moved under does not", () => {
  const at = (type: string, screenX: number, screenY: number) =>
    window.dispatchEvent(new PointerEvent(type, { screenX, screenY }));
  at("pointermove", 10, 20);

  window.dispatchEvent(new KeyboardEvent("keydown", { key: "j" }));
  at("pointerover", 10, 20);
  at("pointermove", 10, 20);
  expect(modality.keys).toBe(true);

  at("pointermove", 11, 20);
  expect(modality.keys).toBe(false);
});

test("the pointer rests where the layout moved something under it, and not where it moved", () => {
  const at = (type: string, screenX: number) =>
    window.dispatchEvent(new MouseEvent(type, { screenX }));

  at("mousemove", 10);
  at("mouseover", 10);
  expect(modality.resting).toBe(true);

  at("mouseover", 11);
  expect(modality.resting).toBe(false);
  at("mousemove", 11);
  expect(modality.resting).toBe(false);
});

test("has seen a key pressed before anything asked", async () => {
  vi.resetModules();
  const fresh = await import("./modality.svelte");

  window.dispatchEvent(new KeyboardEvent("keydown", { key: "f" }));

  expect(fresh.modality.keys).toBe(true);
});
