import { describe, expect, it } from "vitest";

import { byName } from "./by-name";

describe("a list by name", () => {
  it("sorts regardless of case, leaving what it was given alone", () => {
    const given = [{ name: "Zed" }, { name: "beta" }, { name: "Alpha" }];

    expect(byName(given).map((one) => one.name)).toEqual([
      "Alpha",
      "beta",
      "Zed",
    ]);
    expect(given.map((one) => one.name)).toEqual(["Zed", "beta", "Alpha"]);
  });
});
