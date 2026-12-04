import { describe, expect, it } from "vitest";

import {
  actionOf,
  clamped,
  clearing,
  cycled,
  draftOf,
  fieldEntered,
  firstChoice,
  moved,
  removed,
  stepOf,
  stepped,
  stopAt,
  stopsOf,
  tagEntered,
  type Pressed,
} from "./state";

const key = (name: string, more: Partial<Pressed> = {}): Pressed => ({
  name,
  ctrl: false,
  shift: false,
  sequence: name,
  ...more,
});

describe("the stops", () => {
  it("are the note, the tags, each field, and the attachments where there are any", () => {
    expect(stopsOf(["a"], false).map((one) => one.kind)).toEqual([
      "note",
      "tags",
      "field",
    ]);
    expect(stopsOf([], true).at(-1)).toEqual({ kind: "files" });
  });

  it("go round from the last to the first, and back", () => {
    expect(moved(2, 1, 3)).toBe(0);
    expect(moved(0, -1, 3)).toBe(2);
  });

  it("fall back to the last where the focus was past it", () => {
    expect(stopAt(stopsOf([], false), 5)).toEqual({ kind: "tags" });
  });
});

describe("the keys", () => {
  it("do the same wherever the focus is", () => {
    expect(actionOf(key("s", { ctrl: true }))).toBe("capture");
    expect(actionOf(key("return", { ctrl: true }))).toBe("capture");
    expect(actionOf(key("escape"))).toBe("leave");
    expect(actionOf(key("c", { ctrl: true }))).toBe("leave");
    expect(actionOf(key("tab", { shift: true }))).toBe("previous");
    expect(actionOf(key("d", { ctrl: true }))).toBe("clear");
    expect(actionOf(key("d"))).toBeUndefined();
    expect(actionOf(key("return"))).toBeUndefined();
  });

  it("step through what is offered with the arrows, or Ctrl+N and Ctrl+P", () => {
    expect(stepOf(key("down"))).toBe(1);
    expect(stepOf(key("n", { ctrl: true }))).toBe(1);
    expect(stepOf(key("p", { ctrl: true }))).toBe(-1);
    expect(stepOf(key("n"))).toBeUndefined();
  });
});

describe("the highlighted offer", () => {
  it("goes round, and from nothing to either end", () => {
    expect(cycled(2, 3, 1)).toBe(0);
    expect(cycled(0, 3, -1)).toBe(2);
    expect(cycled(-1, 3, 1)).toBe(0);
    expect(cycled(-1, 3, -1)).toBe(2);
    expect(cycled(0, 0, 1)).toBe(-1);
  });

  it("stays within what is offered now", () => {
    expect(clamped(4, 2)).toBe(1);
    expect(clamped(0, 0)).toBe(-1);
    expect(clamped(-1, 3)).toBe(-1);
  });

  it("starts on the default where it is offered", () => {
    expect(firstChoice(["Next", "Inbox"], "", "Inbox")).toBe(1);
  });

  it("starts on nothing where nothing is typed and the default is not offered", () => {
    expect(firstChoice(["Next", "Later"], "", "Inbox")).toBe(-1);
  });

  it("starts on the first offer where something is typed, or there is no default", () => {
    expect(firstChoice(["Next"], "Ne", "Inbox")).toBe(0);
    expect(firstChoice(["Next", "Later"], "")).toBe(0);
    expect(firstChoice([], "x")).toBe(-1);
  });
});

describe("Enter in the tags", () => {
  it("moves on where nothing is typed", () => {
    expect(tagEntered("  ", [], ["a"], 0)).toEqual({ kind: "next" });
  });

  it("takes a tag typed whole, or one nothing offers", () => {
    expect(tagEntered("to", ["to", "todo"], ["to", "todo"], 1)).toEqual({
      kind: "add",
      tag: "to",
    });
    expect(tagEntered("new", ["todo"], [], -1)).toEqual({
      kind: "add",
      tag: "new",
    });
  });

  it("takes the highlighted offer over a part of it", () => {
    expect(
      tagEntered("to", ["todo", "tomorrow"], ["todo", "tomorrow"], 1),
    ).toEqual({ kind: "add", tag: "tomorrow" });
  });
});

describe("Enter in an asked field", () => {
  const values = ["Inbox", "Next"];

  it("takes the highlighted offer over what was typed", () => {
    expect(fieldEntered("Ne", values, ["Next"], 0)).toBe("Next");
  });

  it("keeps a value typed whole", () => {
    expect(fieldEntered("Inbox", values, ["Inbox"], 0)).toBeUndefined();
  });

  it("leaves the default where nothing is highlighted", () => {
    expect(fieldEntered("", values, values, -1)).toBeUndefined();
  });
});

describe("the attachments", () => {
  it("lose the picked one, and pick the one after, or the last", () => {
    expect(removed(["a", "b", "c"], 1)).toEqual({
      files: ["a", "c"],
      picked: 1,
    });
    expect(removed(["a", "b"], 1)).toEqual({ files: ["a"], picked: 0 });
    expect(removed(["a"], 0)).toEqual({ files: [], picked: 0 });
  });

  it("are stepped through within the row", () => {
    expect(stepped(0, -1, 3)).toBe(0);
    expect(stepped(2, 1, 3)).toBe(2);
    expect(stepped(1, 1, 3)).toBe(2);
  });
});

describe("clearing", () => {
  it("arms on the first press and clears on the second", () => {
    const first = clearing(false, "clear");
    expect(first).toEqual({ armed: true, clear: false });
    expect(clearing(first.armed, "clear")).toEqual({
      armed: false,
      clear: true,
    });
  });

  it("is disarmed by any other key", () => {
    expect(clearing(true, undefined)).toEqual({ armed: false, clear: false });
    expect(clearing(true, "next")).toEqual({ armed: false, clear: false });
  });
});

describe("what the draft keeps", () => {
  it("keeps attachments that are paths, and not one only in memory", () => {
    const picture = new File(["png"], "clip.png");

    expect(draftOf("x", ["a"], ["/h/a.pdf", picture])).toEqual({
      text: "x",
      tags: ["a"],
      files: ["/h/a.pdf"],
    });
  });
});
