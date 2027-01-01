import type { Capability } from "@notemap/client";
import { expect, test } from "vitest";

import { firstOrLastOf } from "./first-or-last";

const capability = (properties: Record<string, unknown>) =>
  ({
    name: "create-or-append",
    accepts: ["text"],
    argumentsSchema: {
      type: "object",
      properties: {
        path: { type: "string", "x-notemap-path": true },
        ...properties,
      },
    },
  }) as unknown as Capability;

const APPENDING = capability({
  at: { type: "string", enum: ["first", "last"], default: "last" },
});

test.each([
  ["a note", { path: "todo.md", at: "first" }, "first"],
  ["a note, saying neither", { path: "todo.md" }, "last"],
  ["a name from the item", { path: "log/{{item}}.md", at: "first" }, "first"],
  ["a folder", { path: "projects/", at: "first" }, undefined],
  ["the top folder", { at: "first" }, undefined],
])("a template filing into %s", (_, args, said) => {
  expect(firstOrLastOf({ arguments: args }, APPENDING)).toBe(said);
});

test("a place asked each time may name a note, whatever its default", () => {
  const template = { arguments: { path: "projects/", at: "first" } };
  expect(firstOrLastOf({ ...template, asked: { path: {} } }, APPENDING)).toBe(
    "first",
  );
});

test("one asked each time is left to what the template asks", () => {
  expect(
    firstOrLastOf(
      { arguments: { path: "todo.md", at: "first" }, asked: { at: {} } },
      APPENDING,
    ),
  ).toBeUndefined();
});

test("a capability that files neither first nor last says nothing", () => {
  const args = { path: "todo.md" };
  expect(firstOrLastOf({ arguments: args }, capability({}))).toBeUndefined();
});

test("with no description, what the template holds is all there is to say", () => {
  const said = (args: Record<string, string>) =>
    firstOrLastOf({ arguments: args }, undefined);

  expect(said({ path: "todo.md", at: "first" })).toBe("first");
  expect(said({ path: "projects/", at: "first" })).toBeUndefined();
  expect(said({ path: "todo.md" })).toBeUndefined();
});
