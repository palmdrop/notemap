import { describe, expect, it } from "vitest";

import type { DestinationKind } from "@notemap/client";

import { lookOf } from "../destinations/looks";
import { askingToWithdraw } from "./presence";

function aKind(
  name: string,
  unit: string,
  form: DestinationKind["form"],
): DestinationKind {
  return { name, label: name, unit, form, settingsSchema: {} };
}

const KINDS = [
  aKind("vault", "file", "folder"),
  aKind("dav", "file", "remote-folder"),
  aKind("channel", "block", "board"),
  aKind("keep", "bookmark", "bookmarks"),
];

const look = (name: string | undefined) => lookOf(KINDS, name);

describe("what withdrawing asks", () => {
  it("names the file still there, and claims nothing about what is in it", () => {
    expect(
      askingToWithdraw(
        { kind: "present", found: 1, of: 1 },
        look("vault"),
        "inbox/a-thought.md",
      ),
    ).toBe("The file a-thought.md is still there. Withdraw anyway?");
  });

  it("counts the blocks still in the channel", () => {
    expect(
      askingToWithdraw(
        { kind: "present", found: 3, of: 5 },
        look("channel"),
        "reading",
      ),
    ).toBe("3 of 5 blocks are still there. Withdraw anyway?");
  });

  it("says one block as the block", () => {
    expect(
      askingToWithdraw(
        { kind: "present", found: 1, of: 1 },
        look("channel"),
        "1001",
      ),
    ).toBe("The block is still there. Withdraw anyway?");
  });

  it("says a bookmark as the bookmark", () => {
    expect(
      askingToWithdraw({ kind: "absent" }, look("keep"), "bookmark-1"),
    ).toBe("The bookmark is not there any more. Withdraw?");
  });

  it("says a file that is gone is gone", () => {
    expect(
      askingToWithdraw({ kind: "absent" }, look("dav"), "inbox/a-thought.md"),
    ).toBe("The file a-thought.md is not there any more. Withdraw?");
  });

  it("counts in the unit a made-up kind says it leaves", () => {
    expect(
      askingToWithdraw(
        { kind: "present", found: 2, of: 4 },
        lookOf([aKind("kanban", "card", "board")], "kanban"),
        "board-1",
      ),
    ).toBe("2 of 4 cards are still there. Withdraw anyway?");
  });

  it("names nothing where the kind is not one the cache holds", () => {
    expect(
      askingToWithdraw({ kind: "absent" }, look("gone"), "inbox/a-thought.md"),
    ).toBe("It is not there any more. Withdraw?");
    expect(
      askingToWithdraw(
        { kind: "present", found: 1, of: 1 },
        lookOf(undefined, "vault"),
        "x.md",
      ),
    ).toBe("It is still there. Withdraw anyway?");
  });

  it("counts without a unit where the kind is not one the cache holds", () => {
    expect(
      askingToWithdraw(
        { kind: "present", found: 2, of: 3 },
        look("gone"),
        "inbox/a-thought.md",
      ),
    ).toBe("2 of 3 are still there. Withdraw anyway?");
  });

  it("asks plainly where nothing could be said", () => {
    expect(askingToWithdraw({ kind: "unknown" }, look("vault"), "x.md")).toBe(
      "Withdraw?",
    );
    expect(askingToWithdraw(undefined, look(undefined), undefined)).toBe(
      "Withdraw?",
    );
  });
});
