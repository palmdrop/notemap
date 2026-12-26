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
  windowed,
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
    expect(actionOf(key("v", { ctrl: true, shift: true }))).toBe("clipboard");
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

  it("starts on nothing where nothing is typed", () => {
    expect(firstChoice(["Next", "Later"], "")).toBe(-1);
  });

  it("starts on the first offer where something is typed", () => {
    expect(firstChoice(["Next"], "Ne", "Inbox")).toBe(0);
    expect(firstChoice([], "x")).toBe(-1);
  });

  it("starts on nothing where the first offer only holds the letters typed, so Enter keeps them", () => {
    const offered = ["chart"];
    const choice = firstChoice(offered, "cat");
    expect(choice).toBe(-1);
    expect(tagEntered("cat", offered, choice)).toEqual({
      kind: "add",
      tag: "cat",
    });
    expect(firstChoice(["education"], "cat")).toBe(0);
  });

  it("starts on the first offer where it holds what was typed with a dash for a space", () => {
    expect(firstChoice(["to-watch"], "to watch")).toBe(0);
    expect(firstChoice(["and-so"], "andso")).toBe(0);
  });

  it("starts on nothing where the first offer only holds the words typed out of order", () => {
    expect(firstChoice(["to-watch"], "watch to")).toBe(-1);
  });
});

describe("the offers on one line", () => {
  const offers = ["alpha", "beta", "gamma", "delta", "epsilon"];

  it("are drawn whole where they fit, the highlighted one in brackets", () => {
    expect(windowed(offers, 1, 80, 0)).toEqual({
      line: "alpha  [beta]  gamma  delta  epsilon",
      start: 0,
    });
  });

  it("say there is more after", () => {
    expect(windowed(offers, -1, 20, 0).line).toBe("alpha  beta  gamma ›");
  });

  it("scroll just far enough to show the highlighted one", () => {
    const { line, start } = windowed(offers, 3, 20, 0);

    expect(line).toContain("[delta]");
    expect(line.startsWith("‹ ")).toBe(true);
    expect(line.length).toBeLessThanOrEqual(20);
    expect(start).toBe(2);
  });

  it("stay where they were while the highlighted one is in view", () => {
    expect(windowed(offers, 3, 20, 2).start).toBe(2);
    expect(windowed(offers, 2, 20, 2).start).toBe(2);
  });

  it("scroll back to a highlighted one before them", () => {
    expect(windowed(offers, 0, 20, 3)).toMatchObject({ start: 0 });
  });

  it("are nothing where nothing is offered", () => {
    expect(windowed([], -1, 20, 4)).toEqual({ line: "", start: 0 });
  });
});

describe("Enter in the tags", () => {
  it("moves on where nothing is typed or highlighted", () => {
    expect(tagEntered("  ", ["a"], -1)).toEqual({ kind: "next" });
  });

  it("takes the offer highlighted with nothing typed", () => {
    expect(tagEntered("", ["a", "b"], 1)).toEqual({
      kind: "add",
      tag: "b",
    });
  });

  it("takes what was typed where nothing is highlighted", () => {
    expect(tagEntered("new", [], -1)).toEqual({ kind: "add", tag: "new" });
  });

  it("takes the highlighted offer over a part of it", () => {
    expect(tagEntered("to", ["todo", "tomorrow"], 1)).toEqual({
      kind: "add",
      tag: "tomorrow",
    });
  });

  it("starts on a tag typed whole, and takes the one stepped to from it", () => {
    const offered = ["todo", "to", "work/to"];
    const choice = firstChoice(offered, "to");
    expect(tagEntered("to", offered, choice)).toEqual({
      kind: "add",
      tag: "to",
    });
    expect(tagEntered("to", offered, cycled(choice, 3, 1))).toEqual({
      kind: "add",
      tag: "work/to",
    });
  });

  it("starts on a tag typed whole with spaces around it", () => {
    expect(firstChoice(["todo", "to"], " to ")).toBe(1);
  });
});

describe("Enter in an asked field", () => {
  const values = ["Inbox", "Next"];

  it("takes the highlighted offer over what was typed", () => {
    expect(fieldEntered(["Next"], 0)).toBe("Next");
  });

  it("starts on a value typed whole, over the default", () => {
    expect(firstChoice(["Inbox/Later", "Inbox"], "Inbox", "Inbox/Later")).toBe(
      1,
    );
  });

  it("takes the offer stepped to from a value typed whole", () => {
    const offered = ["Inbox/Later", "Inbox", "Inbox/Soon"];
    const choice = firstChoice(offered, "Inbox");
    expect(fieldEntered(offered, choice)).toBe("Inbox");
    expect(fieldEntered(offered, cycled(choice, 3, 1))).toBe("Inbox/Soon");
  });

  it("leaves the default where nothing is highlighted", () => {
    expect(fieldEntered(values, -1)).toBeUndefined();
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
