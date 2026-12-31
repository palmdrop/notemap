import { afterEach, describe, expect, it, test, vi } from "vitest";

import { activates, chord, spoken, writing } from "./keys";

function keydown(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent("keydown", init);
}

function aimed(init: KeyboardEventInit, target: EventTarget): KeyboardEvent {
  const event = keydown(init);
  Object.defineProperty(event, "target", { value: target });
  return event;
}

describe("the chord a keydown is", () => {
  it("is the character itself for a shifted letter, shift never named beside it", () => {
    expect(chord(keydown({ key: "D", shiftKey: true }))).toBe("D");
  });

  it("is the character itself for punctuation typed with shift", () => {
    expect(chord(keydown({ key: "+", shiftKey: true }))).toBe("+");
  });

  it("names mod on a named key, from either physical key", () => {
    expect(chord(keydown({ key: "Enter", metaKey: true }))).toBe("mod+enter");
    expect(chord(keydown({ key: "Enter", ctrlKey: true }))).toBe("mod+enter");
  });

  it("names shift on a named key", () => {
    expect(chord(keydown({ key: "Tab", shiftKey: true }))).toBe("shift+tab");
  });

  it("is the lowercased name alone for a plain named key", () => {
    expect(chord(keydown({ key: "Escape" }))).toBe("escape");
  });

  it("carries alt as its own prefix, so an alt combination binds nothing", () => {
    expect(chord(keydown({ key: "d", altKey: true }))).toBe("alt+d");
  });
});

describe("a character typed with AltGr or Option", () => {
  const on = (platform: string) =>
    vi.spyOn(navigator, "platform", "get").mockReturnValue(platform);
  afterEach(() => vi.restoreAllMocks());

  it("is the character on a Swedish layout, however the system says AltGr", () => {
    on("Linux x86_64");
    expect(chord(keydown({ key: "[", modifierAltGraph: true }))).toBe("[");
    on("Win32");
    expect(
      chord(
        keydown({
          key: "[",
          modifierAltGraph: true,
          ctrlKey: true,
          altKey: true,
        }),
      ),
    ).toBe("[");
    on("MacIntel");
    expect(chord(keydown({ key: "[", altKey: true }))).toBe("[");
  });

  it("keeps ctrl where it is held as well", () => {
    on("Linux x86_64");
    expect(
      chord(keydown({ key: "[", modifierAltGraph: true, ctrlKey: true })),
    ).toBe("mod+[");
    on("MacIntel");
    expect(chord(keydown({ key: "[", altKey: true, metaKey: true }))).toBe(
      "mod+alt+[",
    );
  });

  it("is still a shortcut where Alt types nothing, and on a named key", () => {
    on("Win32");
    expect(chord(keydown({ key: "d", altKey: true }))).toBe("alt+d");
    on("MacIntel");
    expect(chord(keydown({ key: "ArrowUp", altKey: true }))).toBe(
      "alt+arrowup",
    );
  });
});

describe("whether a key was pressed while writing", () => {
  it("is true for an input, a textarea and anything contenteditable", () => {
    const input = document.createElement("input");
    const textarea = document.createElement("textarea");
    const edited = document.createElement("div");
    Object.defineProperty(edited, "isContentEditable", { value: true });

    expect(writing(input)).toBe(true);
    expect(writing(textarea)).toBe(true);
    expect(writing(edited)).toBe(true);
  });

  it("is false for anything else, including nothing at all", () => {
    expect(writing(document.createElement("div"))).toBe(false);
    expect(writing(null)).toBe(false);
  });
});

describe("whether the browser will click what has the focus", () => {
  it("is not for a press held with mod, which is a chord", () => {
    const button = document.createElement("button");
    expect(activates(aimed({ key: "Enter", ctrlKey: true }, button))).toBe(
      false,
    );
  });

  it("is true for ⏎ and space on a control it activates", () => {
    const button = document.createElement("button");
    const link = document.createElement("a");
    const pressed = document.createElement("div");
    pressed.setAttribute("role", "button");

    for (const target of [button, link, pressed]) {
      expect(activates(aimed({ key: "Enter" }, target))).toBe(true);
    }
    expect(activates(aimed({ key: " " }, button))).toBe(true);
  });

  it("is false for any other key, and for anything else focused", () => {
    const button = document.createElement("button");
    expect(activates(aimed({ key: "j" }, button))).toBe(false);
    expect(
      activates(aimed({ key: "Enter" }, document.createElement("div"))),
    ).toBe(false);
  });
});

describe("a chord as a tooltip says it", () => {
  test.each([
    ["mod+enter", "Ctrl+Enter"],
    ["escape", "Esc"],
    [" ", "Space"],
    ["D", "D"],
    ["shift+tab", "Shift+Tab"],
    ["mod+ ", "Ctrl+Space"],
    ["+", "+"],
    ["mod++", "Ctrl++"],
    ["arrowup", "↑"],
  ])("%j is %j", (held, said) => {
    expect(spoken(held)).toBe(said);
  });
});
