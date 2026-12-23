import { describe, expect, it } from "vitest";

import { createApi } from "#api/http";
import { mockTransport } from "#testing/transport";
import type { Operation } from "./operations";
import {
  classifies,
  opposes,
  reclassifies,
  revises,
  sendOperation,
  targetsOf,
} from "./registry";

const AT = "2026-08-17T12:00:00.000Z";

describe("what an operation is about", () => {
  it("names the item a capture is going to create", () => {
    const envelope = {
      id: "minted",
      source: "web",
      sourceItemId: "minted",
      capturedAt: AT,
      payload: { type: "text", content: {}, metadata: {}, assets: [] },
    };

    expect(targetsOf({ kind: "capture", envelope })).toEqual(["minted"]);
  });
});

const CAPTURE_TAGGED: Operation = {
  kind: "capture",
  envelope: {
    id: "one",
    source: "web",
    sourceItemId: "one",
    capturedAt: AT,
    payload: { type: "text", content: {}, metadata: {}, assets: [] },
    tags: ["a"],
  },
};

const EDIT_TAGGED: Operation = {
  kind: "edit",
  item: "one",
  envelope: {
    source: "web",
    sourceItemId: "revision",
    payload: { type: "text", content: {}, metadata: {}, assets: [] },
  },
  tags: ["a"],
};

describe("what an operation does to the tags", () => {
  it.each<[string, Operation, boolean]>([
    ["a tag", { kind: "tag", item: "one", tag: "a" }, true],
    ["an untag", { kind: "untag", item: "one", tag: "a" }, true],
    ["a capture with tags", CAPTURE_TAGGED, true],
    [
      "a capture without",
      { ...CAPTURE_TAGGED, envelope: { ...CAPTURE_TAGGED.envelope, tags: [] } },
      false,
    ],
    ["an edit with tags", EDIT_TAGGED, true],
    ["an edit without", { ...EDIT_TAGGED, tags: [] }, false],
    [
      "a batch untag",
      {
        kind: "batch",
        batch: "b",
        items: ["one"],
        action: { kind: "untag", tag: "a" },
      },
      true,
    ],
    [
      "a batch archive",
      {
        kind: "batch",
        batch: "b",
        items: ["one"],
        action: { kind: "archive" },
      },
      false,
    ],
    ["an archive", { kind: "archive", item: "one" }, false],
    ["an unarchive", { kind: "unarchive", item: "one" }, false],
  ])("%s may change the tags in use: %s", (_, operation, expected) => {
    expect(classifies(operation)).toBe(expected);
  });

  it.each<[string, Operation]>([
    ["a tag", { kind: "tag", item: "one", tag: "a" }],
    ["an untag", { kind: "untag", item: "one", tag: "a" }],
    ["a capture", CAPTURE_TAGGED],
    ["an edit", EDIT_TAGGED],
    [
      "a batch",
      {
        kind: "batch",
        batch: "b",
        items: ["two", "one"],
        action: { kind: "tag", tag: "a" },
      },
    ],
  ])(
    "%s changes the tag it names on its item, and no other",
    (_, operation) => {
      expect(reclassifies(operation, "one", "a")).toBe(true);
      expect(reclassifies(operation, "one", "b")).toBe(false);
      expect(reclassifies(operation, "three", "a")).toBe(false);
    },
  );

  it("a batch that archives changes no tag", () => {
    expect(
      reclassifies(
        {
          kind: "batch",
          batch: "b",
          items: ["one"],
          action: { kind: "archive" },
        },
        "one",
        "a",
      ),
    ).toBe(false);
  });
});

describe("what an operation revises", () => {
  it("names the item an edit is of, and nothing for the rest", () => {
    expect(revises(EDIT_TAGGED)).toEqual(["one"]);
    expect(revises(CAPTURE_TAGGED)).toEqual([]);
    expect(revises({ kind: "tag", item: "one", tag: "a" })).toEqual([]);
  });
});

describe("which operations oppose each other", () => {
  it("pairs archive with unarchive on one item, and nothing else", () => {
    expect(
      opposes(
        { kind: "archive", item: "one" },
        { kind: "unarchive", item: "one" },
      ),
    ).toBe(true);
    expect(
      opposes(
        { kind: "archive", item: "one" },
        { kind: "unarchive", item: "two" },
      ),
    ).toBe(false);
  });

  it("pairs a tag with its own untag, and not with another tag's", () => {
    expect(
      opposes(
        { kind: "tag", item: "one", tag: "a" },
        { kind: "untag", item: "one", tag: "a" },
      ),
    ).toBe(true);
    expect(
      opposes(
        { kind: "tag", item: "one", tag: "a" },
        { kind: "untag", item: "one", tag: "b" },
      ),
    ).toBe(false);
  });

  it("leaves commutative classification alone", () => {
    expect(
      opposes(
        { kind: "tag", item: "one", tag: "a" },
        { kind: "tag", item: "one", tag: "b" },
      ),
    ).toBe(false);
  });
});

describe("a tag sent with values for what its template asks", () => {
  async function bodySent(operation: Operation): Promise<unknown> {
    const bodies: unknown[] = [];
    const api = createApi(
      mockTransport(async (request) => {
        bodies.push(await request.json());
        return new Response(
          JSON.stringify({
            id: "one",
            source: "web",
            sourceItemId: "one",
            payload: { type: "note", content: {}, metadata: {}, assets: [] },
            tags: [],
            createdAt: AT,
            modifiedAt: AT,
            revisedInto: [],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }),
    );
    await sendOperation(
      { api, bytes: () => Promise.resolve(undefined) },
      operation,
    );
    return bodies[0];
  }

  it("carries them beside the tag", async () => {
    expect(
      await bodySent({
        kind: "tag",
        item: "one",
        tag: "route/todo",
        arguments: { heading: "Next" },
      }),
    ).toEqual({ tag: "route/todo", arguments: { heading: "Next" } });
  });

  it("sends the tag alone where it was given none", async () => {
    expect(
      await bodySent({ kind: "tag", item: "one", tag: "route/todo" }),
    ).toEqual({ tag: "route/todo" });
  });
});
