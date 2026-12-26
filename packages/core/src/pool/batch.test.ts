import { describe, expect, it } from "vitest";

import type { Tagged } from "#types/api/pool";
import type {
  ArchiveRefusal,
  RoutingRefusal,
  TagRefusal,
} from "#types/api/refusal";
import type {
  BatchId,
  ItemId,
  RoutingRecordId,
  SourceId,
  TagName,
  Timestamp,
} from "#types/domain/ids";
import type { Item } from "#types/domain/item";
import type { RoutingRecord } from "#types/domain/routing";
import type { Result } from "#types/result";
import { ok, refused } from "#utils/result";

import { runBatch, type BatchSteps } from "./batch";

const BATCH = "batch-1" as BatchId;
const A = "item-a" as ItemId;
const B = "item-b" as ItemId;
const TAG = "kind/quote" as TagName;
const TRIGGER = "route/vault" as TagName;
const RECORD = "record-1" as RoutingRecordId;
const EARLIER = "record-earlier" as RoutingRecordId;

function item(id: ItemId): Item {
  return {
    id,
    source: "clipper" as SourceId,
    sourceItemId: id,
    payload: {
      type: "note" as Item["payload"]["type"],
      content: { body: "a thought" },
      metadata: {},
      assets: [],
    },
    tags: [],
    createdAt: "2026-08-06T09:00:00.000Z" as Timestamp,
    modifiedAt: "2026-08-06T09:00:00.000Z" as Timestamp,
    processedAt: "2026-08-06T09:00:00.000Z" as Timestamp,
    revisedInto: [],
  };
}

type Calls = { kind: string; args: readonly unknown[] }[];

const notCalled = (name: string) => () => {
  throw new Error(`${name} was not expected`);
};

/** Steps that answer as given and record what they were asked. */
function steps(
  answers: Partial<{
    tag: (id: ItemId) => Result<Tagged, TagRefusal>;
    untag: (id: ItemId) => Result<Tagged, TagRefusal>;
    archive: (id: ItemId) => Result<Item, ArchiveRefusal>;
    unarchive: (id: ItemId) => Result<Item, ArchiveRefusal>;
    item: (id: ItemId) => Item | undefined;
    triggers: boolean;
    reservedBy: (id: ItemId) => RoutingRecordId | undefined;
    mark: (id: ItemId) => Result<RoutingRecord, RoutingRefusal>;
    markedBy: (id: ItemId) => RoutingRecordId | undefined;
    byHand: (id: ItemId) => boolean;
  }>,
): { steps: BatchSteps; calls: Calls } {
  const calls: Calls = [];
  const asked =
    <A extends unknown[], R>(
      kind: string,
      answer: ((...args: A) => R) | undefined,
    ) =>
    async (...args: A): Promise<R> => {
      calls.push({ kind, args });
      if (answer === undefined) return notCalled(kind)() as never;
      return answer(...args);
    };
  return {
    calls,
    steps: {
      tag: asked("tag", answers.tag),
      untag: asked("untag", answers.untag),
      archive: asked("archive", answers.archive),
      unarchive: asked("unarchive", answers.unarchive),
      item: asked("item", answers.item),
      triggers: asked("triggers", () => answers.triggers ?? false),
      reservedBy: asked("reservedBy", answers.reservedBy),
      mark: asked("mark", answers.mark),
      markedBy: asked("markedBy", answers.markedBy ?? (() => undefined)),
      byHand: asked("byHand", answers.byHand ?? (() => false)),
    },
  };
}

const outcomes = (answer: readonly { id: ItemId; outcome: string }[]) =>
  answer.map(({ id, outcome }) => [id, outcome]);

describe("a batch tagging with a tag no template declares", () => {
  it("answers tagged where the tag landed and skipped where it was carried already", async () => {
    const { steps: given, calls } = steps({
      tag: (id) => ok({ item: item(id), changed: id === A }),
    });

    const answer = await runBatch(given, BATCH, [A, B], {
      kind: "tag",
      tag: TAG,
    });

    expect(outcomes(answer)).toEqual([
      [A, "tagged"],
      [B, "skipped"],
    ]);
    expect(calls.filter((call) => call.kind === "reservedBy")).toEqual([]);
  });

  it("asks whether the tag is a trigger once, not per item", async () => {
    const { steps: given, calls } = steps({
      tag: (id) => ok({ item: item(id), changed: true }),
    });

    await runBatch(given, BATCH, [A, B], { kind: "tag", tag: TAG });

    expect(calls.filter((call) => call.kind === "triggers")).toEqual([
      { kind: "triggers", args: [TAG] },
    ]);
  });

  it("tags with the batch and the arguments given", async () => {
    const { steps: given, calls } = steps({
      tag: (id) => ok({ item: item(id), changed: true }),
    });

    await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TAG,
      arguments: { list: "Next" },
    });

    expect(calls.find((call) => call.kind === "tag")?.args).toEqual([
      A,
      TAG,
      BATCH,
      { list: "Next" },
    ]);
  });

  it("answers a refused item with its refusal and goes on to the next", async () => {
    const refusal = { kind: "no-such-item", item: A } as const;
    const { steps: given } = steps({
      tag: (id) =>
        id === A ? refused(refusal) : ok({ item: item(id), changed: true }),
    });

    const answer = await runBatch(given, BATCH, [A, B], {
      kind: "tag",
      tag: TAG,
    });

    expect(answer).toEqual([
      { id: A, outcome: "refused", refusal },
      { id: B, outcome: "tagged", item: item(B) },
    ]);
  });
});

describe("a batch tagging with a trigger tag", () => {
  it("answers the reservation the tag fired", async () => {
    const { steps: given, calls } = steps({
      triggers: true,
      tag: (id) => ok({ item: item(id), changed: true, fired: RECORD }),
    });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TRIGGER,
    });

    expect(answer).toEqual([
      { id: A, outcome: "reserved", record: RECORD, item: item(A) },
    ]);
    expect(calls.filter((call) => call.kind === "reservedBy")).toEqual([]);
  });

  it("skips an item the tag landed on without firing, as one the template filed already", async () => {
    const { steps: given, calls } = steps({
      triggers: true,
      tag: (id) => ok({ item: item(id), changed: true }),
    });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TRIGGER,
    });

    expect(outcomes(answer)).toEqual([[A, "skipped"]]);
    expect(calls.filter((call) => call.kind === "reservedBy")).toEqual([]);
  });

  it("sent again, answers the reservation this batch holds on an item already carrying the tag", async () => {
    const { steps: given, calls } = steps({
      triggers: true,
      tag: (id) => ok({ item: item(id), changed: false }),
      reservedBy: () => RECORD,
    });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TRIGGER,
    });

    expect(answer).toEqual([
      { id: A, outcome: "reserved", record: RECORD, item: item(A) },
    ]);
    expect(calls.find((call) => call.kind === "reservedBy")?.args).toEqual([
      A,
      BATCH,
    ]);
  });

  it("skips an item already carrying the tag where this batch holds nothing on it", async () => {
    const { steps: given } = steps({
      triggers: true,
      tag: (id) => ok({ item: item(id), changed: false }),
      reservedBy: () => undefined,
    });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TRIGGER,
    });

    expect(outcomes(answer)).toEqual([[A, "skipped"]]);
  });

  it("answers a fired reservation over one read back", async () => {
    const { steps: given } = steps({
      triggers: true,
      tag: (id) => ok({ item: item(id), changed: false, fired: RECORD }),
      reservedBy: () => EARLIER,
    });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "tag",
      tag: TRIGGER,
    });

    expect(answer).toMatchObject([{ outcome: "reserved", record: RECORD }]);
  });
});

describe("a batch untagging", () => {
  it("answers untagged where the tag came off and skipped where there was none", async () => {
    const { steps: given, calls } = steps({
      untag: (id) => ok({ item: item(id), changed: id === A }),
    });

    const answer = await runBatch(given, BATCH, [A, B], {
      kind: "untag",
      tag: TAG,
    });

    expect(outcomes(answer)).toEqual([
      [A, "untagged"],
      [B, "skipped"],
    ]);
    expect(calls.find((call) => call.kind === "untag")?.args).toEqual([
      A,
      TAG,
      BATCH,
    ]);
    expect(calls.filter((call) => call.kind === "triggers")).toEqual([]);
  });

  it("answers a refused untag with its refusal", async () => {
    const refusal = { kind: "tag-invalid", tag: " " } as const;
    const { steps: given } = steps({ untag: () => refused(refusal) });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "untag",
      tag: " " as TagName,
    });

    expect(answer).toEqual([{ id: A, outcome: "refused", refusal }]);
  });
});

describe("a batch archiving", () => {
  const already = (id: ItemId): Result<Item, ArchiveRefusal> =>
    refused({
      kind: "already-archived",
      item: id,
      at: "2026-08-06T09:00:00.000Z" as Timestamp,
    } as const);

  it("archives with the reason and the batch", async () => {
    const { steps: given, calls } = steps({ archive: (id) => ok(item(id)) });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "archive",
      reason: "done",
    });

    expect(answer).toEqual([{ id: A, outcome: "archived", item: item(A) }]);
    expect(calls.find((call) => call.kind === "archive")?.args).toEqual([
      A,
      "done",
      BATCH,
    ]);
  });

  it("skips an item already archived, answering it as it stands", async () => {
    const { steps: given } = steps({
      archive: already,
      item: (id) => item(id),
    });

    const answer = await runBatch(given, BATCH, [A], { kind: "archive" });

    expect(answer).toEqual([{ id: A, outcome: "skipped", item: item(A) }]);
  });

  it("refuses an item already archived that is gone by the time it is read", async () => {
    const { steps: given } = steps({ archive: already, item: () => undefined });

    const answer = await runBatch(given, BATCH, [A], { kind: "archive" });

    expect(answer).toMatchObject([
      { id: A, outcome: "refused", refusal: { kind: "already-archived" } },
    ]);
  });

  it("refuses an item that is not there", async () => {
    const refusal = { kind: "no-such-item", item: A } as const;
    const { steps: given, calls } = steps({ archive: () => refused(refusal) });

    const answer = await runBatch(given, BATCH, [A], { kind: "archive" });

    expect(answer).toEqual([{ id: A, outcome: "refused", refusal }]);
    expect(calls.filter((call) => call.kind === "item")).toEqual([]);
  });

  it("does not take not-archived as already settled", async () => {
    const refusal = { kind: "not-archived", item: A } as const;
    const { steps: given } = steps({ archive: () => refused(refusal) });

    const answer = await runBatch(given, BATCH, [A], { kind: "archive" });

    expect(answer).toEqual([{ id: A, outcome: "refused", refusal }]);
  });
});

describe("a batch unarchiving", () => {
  it("unarchives with the batch, and skips an item that was not archived", async () => {
    const { steps: given, calls } = steps({
      unarchive: (id) =>
        id === A
          ? ok(item(id))
          : refused({ kind: "not-archived", item: id } as const),
      item: (id) => item(id),
    });

    const answer = await runBatch(given, BATCH, [A, B], { kind: "unarchive" });

    expect(outcomes(answer)).toEqual([
      [A, "unarchived"],
      [B, "skipped"],
    ]);
    expect(calls.find((call) => call.kind === "unarchive")?.args).toEqual([
      A,
      BATCH,
    ]);
  });

  it("does not take already-archived as already settled", async () => {
    const refusal = {
      kind: "already-archived",
      item: A,
      at: "2026-08-06T09:00:00.000Z" as Timestamp,
    } as const;
    const { steps: given } = steps({ unarchive: () => refused(refusal) });

    const answer = await runBatch(given, BATCH, [A], { kind: "unarchive" });

    expect(answer).toEqual([{ id: A, outcome: "refused", refusal }]);
  });
});

describe("the items of a batch", () => {
  it("are acted on once each, in the order first named", async () => {
    const { steps: given, calls } = steps({ archive: (id) => ok(item(id)) });

    const answer = await runBatch(given, BATCH, [B, A, B], {
      kind: "archive",
    });

    expect(outcomes(answer)).toEqual([
      [B, "archived"],
      [A, "archived"],
    ]);
    expect(calls.map((call) => call.args[0])).toEqual([B, A]);
  });
});

describe("a batch marking Manual", () => {
  const mark = (id: ItemId): RoutingRecord => ({
    id: `mark-${id}` as RoutingRecordId,
    item: id,
    target: { kind: "user", place: { words: "Apple Notes" } },
    state: "delivered",
    at: "2026-08-06T10:00:00.000Z" as Timestamp,
  });

  it("marks each item with the one mark and the batch, answering the record it made", async () => {
    const { steps: given, calls } = steps({
      mark: (id) => ok(mark(id)),
      item: (id) => item(id),
    });

    const answer = await runBatch(given, BATCH, [A, B], {
      kind: "mark",
      place: { words: "Apple Notes" },
      note: "p.12",
    });

    expect(answer).toEqual([
      { id: A, outcome: "marked", record: mark(A).id, item: item(A) },
      { id: B, outcome: "marked", record: mark(B).id, item: item(B) },
    ]);
    expect(calls.find((call) => call.kind === "mark")?.args).toEqual([
      A,
      { place: { words: "Apple Notes" }, note: "p.12" },
      BATCH,
    ]);
  });

  it("sent again, answers the mark it made the first time and makes none", async () => {
    const { steps: given, calls } = steps({
      markedBy: () => EARLIER,
      item: (id) => item(id),
    });

    const answer = await runBatch(given, BATCH, [A], { kind: "mark" });

    expect(answer).toEqual([
      { id: A, outcome: "marked", record: EARLIER, item: item(A) },
    ]);
    expect(calls.map((call) => call.kind)).not.toContain("mark");
  });

  it("skips an item already marked by hand, marking it no second time", async () => {
    const { steps: given, calls } = steps({
      byHand: () => true,
      item: (id) => item(id),
    });

    const answer = await runBatch(given, BATCH, [A], { kind: "mark" });

    expect(answer).toEqual([{ id: A, outcome: "skipped", item: item(A) }]);
    expect(calls.map((call) => call.kind)).not.toContain("mark");
  });

  it("answers a refused mark with its refusal", async () => {
    const retired = {
      kind: "destination-retired",
      destination: "vault",
    } as RoutingRefusal;
    const { steps: given } = steps({ mark: () => refused(retired) });

    const answer = await runBatch(given, BATCH, [A], {
      kind: "mark",
      place: { destination: "vault" as never },
    });

    expect(answer).toEqual([{ id: A, outcome: "refused", refusal: retired }]);
  });
});
