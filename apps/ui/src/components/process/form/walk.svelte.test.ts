import { beforeEach, describe, expect, it, vi } from "vitest";

import { SEND, Walk, WHERE, type Option, type Stop } from "./walk.svelte";

/** Three questions, the middle one a choice, and Route. */
const STOPS: readonly Stop[] = [
  { id: WHERE, asks: "line" },
  { id: "lands", asks: "choice" },
  { id: "list", asks: "line", begins: "Next" },
  { id: "tags" },
  { id: SEND },
];

let stops = [...STOPS];
let taken: string[] = [];
let walk: Walk;

const row = (key: string, more: Partial<Option> = {}): Option => ({
  key,
  label: key,
  take: () => void taken.push(key),
  ...more,
});

const offers = (...keys: readonly (string | Option)[]) =>
  walk.offered({
    rows: keys.map((one) => (typeof one === "string" ? row(one) : one)),
  });

beforeEach(() => {
  stops = [...STOPS];
  taken = [];
  walk = new Walk(() => stops);
});

const at = () => [walk.at, walk.open, walk.typing];

describe("opening", () => {
  it("puts the caret in a line, and the keys on a choice", () => {
    walk.goTo(WHERE);
    expect(at()).toEqual([WHERE, true, true]);
    walk.goTo("lands");
    expect(at()).toEqual(["lands", true, false]);
  });

  it("begins a line on what it holds", () => {
    walk.goTo("list");
    expect(walk.typed).toBe("Next");
  });

  it("only stands on what asks nothing", () => {
    walk.goTo("tags");
    expect(at()).toEqual(["tags", false, false]);
  });

  it("marks what is held, else the first that can be taken", () => {
    walk.goTo(WHERE);
    offers(row("a", { refusal: "asleep" }), "b", "c");
    expect(walk.marked?.key).toBe("b");
    walk.goTo("list");
    offers("a", row("b", { on: true }));
    expect(walk.marked?.key).toBe("b");
  });
});

describe("walking", () => {
  it("goes round the rows while the caret is in the line, passing over a refused one", () => {
    walk.goTo(WHERE);
    offers("a", row("b", { refusal: "asleep" }), "c");
    walk.move(1);
    expect(walk.marked?.key).toBe("c");
    walk.move(1);
    expect(walk.marked?.key).toBe("a");
    expect(walk.at).toBe(WHERE);
  });

  it("with the keys walks out of an open line past either end", () => {
    walk.goTo("list");
    offers("a", "b");
    walk.toKeys();
    walk.move(1);
    expect(at()).toEqual(["list", true, false]);
    walk.move(1);
    expect(at()).toEqual(["tags", false, false]);
    walk.goTo("list", false);
    offers("a", "b");
    walk.move(-1);
    expect(at()).toEqual(["lands", false, false]);
  });

  it("stays inside an open choice", () => {
    walk.goTo("lands");
    offers("first", "last");
    walk.move(-1);
    expect(walk.marked?.key).toBe("last");
    walk.move(1);
    expect(walk.marked?.key).toBe("first");
    expect(walk.at).toBe("lands");
    walk.close();
    walk.move(1);
    expect(walk.at).toBe("list");
  });

  it("stops at the first question and at Route", () => {
    walk.stand(WHERE);
    walk.move(-1);
    expect(walk.at).toBe(WHERE);
    walk.stand(SEND);
    walk.move(1);
    expect(walk.at).toBe(SEND);
  });

  it("keeps the row stood on while others arrive above it", () => {
    walk.goTo(WHERE);
    offers("b");
    offers("a", "b");
    expect(walk.marked?.key).toBe("b");
  });

  it("lets a choice follow its default until it is walked", () => {
    walk.goTo("lands");
    offers("first", row("last", { on: true }));
    offers(row("first", { on: true }), "last");
    expect(walk.marked?.key).toBe("first");
    walk.move(1);
    offers(row("first", { on: true }), "last");
    expect(walk.marked?.key).toBe("last");
  });
});

describe("answering", () => {
  it("closes, and goes on to the next question not met", () => {
    walk.goTo(WHERE);
    offers("a");
    walk.take();
    expect(taken).toEqual(["a"]);
    expect(at()).toEqual([WHERE, false, false]);
    expect(walk.going).toBe(true);
    walk.onward();
    expect(at()).toEqual(["lands", true, false]);
  });

  it("passes over a question met already, and ends on Route", () => {
    walk.goTo("lands");
    walk.goTo("list");
    walk.goTo(WHERE);
    walk.onward();
    expect(walk.at).toBe(SEND);
  });

  it("passes over one its default answers, unless it is still wanting", () => {
    const lands = (more: Partial<Stop>): void => {
      stops = STOPS.map((one) =>
        one.id === "lands" ? { ...one, passed: true, ...more } : one,
      );
    };
    lands({});
    walk.goTo(WHERE);
    walk.onward();
    expect(walk.at).toBe("list");
    walk.back();
    expect(at()).toEqual(["lands", true, false]);

    lands({ wanting: true });
    walk.goTo(WHERE);
    walk.onward();
    expect(walk.at).toBe("lands");
  });

  it("goes to one still wanting an answer before it ends", () => {
    walk.goTo(WHERE);
    walk.goTo("list");
    stops = stops.map((one) =>
      one.id === WHERE ? { ...one, wanting: true } : one,
    );
    walk.onward();
    expect(at()).toEqual([WHERE, true, true]);
  });

  it("asks a forgotten one again", () => {
    walk.goTo("lands");
    walk.goTo("list");
    walk.forget((id) => id === "lands");
    walk.goTo(WHERE);
    walk.onward();
    expect(walk.at).toBe("lands");
  });

  it("goes nowhere by itself once the person has moved", () => {
    walk.goTo(WHERE);
    offers("a");
    walk.take();
    walk.move(1);
    expect(walk.going).toBe(false);
  });

  it("takes no refused row, and goes into one that leads further", () => {
    let into = 0;
    walk.goTo(WHERE);
    offers(row("a", { refusal: "asleep" }));
    walk.take(walk.rows[0]);
    walk.take();
    offers(row("in", { into: () => (into += 1) }));
    walk.take();
    walk.into();
    expect([into, taken, walk.open]).toEqual([2, [], true]);
  });

  it("into does nothing on a row that is an answer", () => {
    walk.goTo(WHERE);
    offers("a");
    walk.into();
    expect(taken).toEqual([]);
  });
});

describe("answering what is open, to route", () => {
  it("picks the option stood on", () => {
    walk.goTo("lands");
    offers("first", row("last", { on: true }));
    walk.move(-1);
    expect(walk.answer()).toBe(true);
    expect(taken).toEqual(["first"]);
  });

  it("leaves a line nobody typed in or walked", () => {
    walk.goTo("list");
    offers("a");
    expect(walk.answer()).toBe(true);
    expect(taken).toEqual([]);
  });

  it("goes into a row that leads further in, and is not done", () => {
    const into = vi.fn();
    walk.goTo("list");
    offers(row("projects/", { into }));
    expect(walk.answer()).toBe(false);
    expect(into).toHaveBeenCalledOnce();
    expect(walk.open).toBe(true);
  });

  it("takes a line that was typed in, and refuses where nothing answers it", () => {
    walk.goTo("list");
    walk.type("a");
    offers();
    expect(walk.answer()).toBe(false);
    offers("a");
    expect(walk.answer()).toBe(true);
    expect(taken).toEqual(["a"]);
  });
});

describe("one step back", () => {
  it("opens the question before, in the state the keys were in", () => {
    walk.goTo("list");
    walk.type("");
    walk.back();
    expect(at()).toEqual(["lands", true, false]);
    walk.back();
    expect(at()).toEqual([WHERE, true, false]);
    walk.back();
    expect(at()).toEqual([WHERE, true, false]);
  });

  it("clears what was typed first", () => {
    walk.goTo("list");
    walk.toKeys();
    walk.back();
    expect([walk.at, walk.typed]).toEqual(["list", ""]);
    walk.back();
    expect(walk.at).toBe("lands");
  });

  it("goes up a level where there is one", () => {
    let level = 1;
    walk.goTo("list");
    walk.offered({ rows: [], up: () => level-- > 0 });
    walk.toKeys();
    walk.back();
    expect(walk.at).toBe("list");
    walk.back();
    expect(walk.at).toBe("lands");
  });

  it("from Route opens the last question", () => {
    walk.stand(SEND);
    walk.back();
    expect(at()).toEqual(["list", true, false]);
  });
});

describe("gone on with somewhere else", () => {
  it("stands where it stood, or on what is still wanting", () => {
    walk.goTo(WHERE);
    walk.goTo("list");
    const stood = walk.hold();
    const other = new Walk(() => stops);
    other.resume(stood);
    expect([other.at, other.open]).toEqual(["list", false]);
    stops = stops.map((one) =>
      one.id === "lands" ? { ...one, wanting: true } : one,
    );
    other.resume(stood);
    expect([other.at, other.open]).toEqual(["lands", true]);
  });

  it("ends on Route where nobody stood anywhere", () => {
    walk.resume();
    expect(walk.at).toBe(SEND);
  });
});

it("goes on from the first where the one stood on has gone", () => {
  walk.stand("list");
  stops = STOPS.filter((one) => one.id !== "list");
  walk.move(1);
  expect(walk.at).toBe(WHERE);
});
