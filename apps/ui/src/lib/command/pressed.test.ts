import { describe, expect, it, test } from "vitest";

import { mayBeTaken, pressed } from "./pressed";

const press = (init: KeyboardEventInit) =>
  pressed(new KeyboardEvent("keydown", init));

describe("a press that gives a command its key", () => {
  test.each([
    [{ key: "x" }, "x"],
    [{ key: "D", shiftKey: true }, "D"],
    [{ key: " " }, " "],
    [{ key: "Enter" }, "enter"],
    [{ key: "Enter", shiftKey: true }, "shift+enter"],
    [{ key: "F2" }, "f2"],
    [{ key: "k", ctrlKey: true }, "mod+k"],
    [{ key: "k", altKey: true }, "alt+k"],
    [{ key: "[", modifierAltGraph: true }, "["],
  ])("%j is %j", (init, chord) => {
    expect(press(init)).toEqual({ kind: "key", chord });
  });
});

test.each(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock"])(
  "%s alone waits for the key it is held for",
  (key) => {
    expect(press({ key })).toEqual({ kind: "waiting" });
  },
);

describe("a press that cannot be a key", () => {
  test.each([
    [{ key: "Escape" }, "Esc is always Back."],
    [{ key: "Enter", metaKey: true }, "Ctrl+Enter is always Save."],
    [{ key: "Tab" }, "Tab moves between controls."],
    [{ key: "Tab", shiftKey: true }, "Tab moves between controls."],
    [{ key: "Dead" }, "That key is only part of typing a character."],
    [{ key: "Process" }, "That key is only part of typing a character."],
    [
      { key: "a", isComposing: true },
      "That key is only part of typing a character.",
    ],
    [{ key: "Unidentified" }, "The browser does not say which key that is."],
    [{ key: "w", ctrlKey: true }, "The browser keeps Ctrl+w."],
    [{ key: "t", metaKey: true }, "The browser keeps Ctrl+t."],
    [{ key: "N", ctrlKey: true, shiftKey: true }, "The browser keeps Ctrl+N."],
    [{ key: "a", ctrlKey: true }, "Ctrl+a is for editing text."],
    [{ key: "c", ctrlKey: true }, "Ctrl+c is for editing text."],
    [{ key: "v", ctrlKey: true }, "Ctrl+v is for editing text."],
    [{ key: "x", ctrlKey: true }, "Ctrl+x is for editing text."],
    [{ key: "z", ctrlKey: true }, "Ctrl+z is for editing text."],
    [{ key: "y", ctrlKey: true }, "Ctrl+y is for editing text."],
  ])("%j says why", (init, why) => {
    expect(press(init)).toEqual({ kind: "refused", why });
  });
});

it("warns of a chord a browser may answer itself, and of no plain key", () => {
  expect(["mod+j", "alt+d", "f5"].filter(mayBeTaken)).toHaveLength(3);
  expect(["j", "D", "enter", " "].filter(mayBeTaken)).toEqual([]);
});
