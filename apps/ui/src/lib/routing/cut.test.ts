import { expect, test } from "vitest";

import { folderCut } from "./cut";

test("cuts before the last folder, keeping the name and what follows it", () => {
  expect(folderCut("notes/deep/todo.md in Vault")).toEqual({
    head: "notes/deep/",
    end: "todo.md in Vault",
  });
});

test("keeps the whole of a place with no folder", () => {
  expect(folderCut("todo.md in Vault")).toEqual({
    head: "",
    end: "todo.md in Vault",
  });
});

test("keeps the slash with the folders when the place is a folder", () => {
  expect(folderCut("notes/inbox/")).toEqual({ head: "notes/inbox/", end: "" });
});
