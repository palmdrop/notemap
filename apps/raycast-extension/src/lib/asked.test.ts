import { describe, expect, it } from "vitest";

import { fieldId, suppliedFrom } from "./asked";

describe("what the form gave for them", () => {
  it("is by tag and field, for the tags still chosen and the fields given anything", () => {
    expect(
      suppliedFrom(
        {
          text: "milk",
          [fieldId("route/todo", "heading")]: " Next ",
          [fieldId("route/todo", "conversion")]: "",
          [fieldId("route/gone", "heading")]: "Next",
        },
        ["route/todo"],
      ),
    ).toEqual({ "route/todo": { heading: "Next" } });
  });
});
