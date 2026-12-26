import { describe, expect, it } from "vitest";

import { holding, stopsOf, turnedOn, type Turn } from "./turn";

const same = (name: string) => name;

describe("the stops a line turns through", () => {
  it("are every match, then what was typed", () => {
    expect(stopsOf(["and-so", "and so"], same, "andso")).toEqual([
      { line: "and-so", item: "and-so" },
      { line: "and so", item: "and so" },
      { line: "andso" },
    ]);
  });

  it("leave out what was typed where a match is exactly that", () => {
    expect(stopsOf(["and-so", "and so"], same, "and so")).toEqual([
      { line: "and-so", item: "and-so" },
      { line: "and so", item: "and so" },
    ]);
  });
});

describe("turning a line", () => {
  const stops = () => stopsOf(["and-so", "and so"], same, "andso");

  it("starts on the first match", () => {
    const turn = turnedOn(undefined, "andso", stops);
    expect(turn?.stops[turn.at]?.line).toBe("and-so");
    expect(turn?.typed).toBe("andso");
  });

  it("goes on to the next while the line holds the last, wrapping back to what was typed", () => {
    let turn: Turn<string> | undefined;
    const lines: string[] = [];
    let line = "andso";
    for (let press = 0; press < 4; press++) {
      turn = turnedOn(turn, line, stops);
      line = turn?.stops[turn.at]?.line ?? line;
      lines.push(line);
    }
    expect(lines).toEqual(["and-so", "and so", "andso", "and-so"]);
  });

  it("starts afresh once something else is typed", () => {
    const first = turnedOn(undefined, "andso", stops);
    expect(holding(first, "and-so")).toBe(true);
    expect(holding(first, "and-s")).toBe(false);
    const again = turnedOn(first, "and-s", () =>
      stopsOf(["and-sour"], same, "and-s"),
    );
    expect(again?.typed).toBe("and-s");
    expect(again?.stops[again.at]?.line).toBe("and-sour");
  });

  it("starts on the mark, and goes on from wherever the mark was walked to", () => {
    const first = turnedOn(undefined, "andso", stops, 1);
    expect(first?.at).toBe(1);
    const walked = turnedOn(first, "and so", stops, 0);
    expect(walked?.at).toBe(1);
  });

  it("is none where nothing matches", () => {
    expect(turnedOn(undefined, "zzz", () => stopsOf([], same, "zzz"))).toBe(
      undefined,
    );
  });
});
