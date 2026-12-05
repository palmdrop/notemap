import { describe, expect, it } from "vitest";

import { steady } from "./steady";

const names = () => steady<string>((name) => name);

describe("a steady list", () => {
  it("takes the first read as it comes", () => {
    expect(names().hold(["b", "a", "c"])).toEqual(["b", "a", "c"]);
  });

  it("keeps the first read's order through a read that reorders it", () => {
    const list = names();
    list.hold(["b", "a", "c"]);

    expect(list.hold(["c", "a", "b"])).toEqual(["b", "a", "c"]);
  });

  it("adds what is new at the end and drops what has gone", () => {
    const list = names();
    list.hold(["b", "a", "c"]);

    expect(list.hold(["d", "c", "b"])).toEqual(["b", "c", "d"]);
  });

  it("keeps a name that went and came back where it first stood", () => {
    const list = names();
    list.hold(["b", "a"]);
    list.hold(["b"]);

    expect(list.hold(["a", "b"])).toEqual(["b", "a"]);
  });

  it("takes the next read as it comes once reset", () => {
    const list = names();
    list.hold(["b", "a"]);
    list.reset();

    expect(list.hold(["a", "b"])).toEqual(["a", "b"]);
  });
});
