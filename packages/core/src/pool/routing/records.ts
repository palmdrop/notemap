import { recordAction } from "../actions";
import { enqueueMirrorWrite } from "../mirror/mirror";
import { ok, refused } from "#utils/result";
import type { PoolPorts, PoolTx } from "#types/api/ports";
import type { SubjectRefusal } from "#types/api/refusal";
import type {
  BatchId,
  DestinationId,
  ItemId,
  RoutingRecordId,
} from "#types/domain/ids";
import type { JsonObject } from "#types/json";
import type {
  ManualMark,
  RememberedAnswer,
  RoutingRecord,
  RoutingTarget,
} from "#types/domain/routing";
import type { PickKey, Result } from "#types/result";
import { ranking } from "../ranking";

/** A destination a Manual mark names is one a person could still pick. */
export type NamedDestinationRefusal =
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "destination-retired";
      readonly destination: DestinationId;
    };

export type RoutingRefusal =
  | SubjectRefusal
  | NamedDestinationRefusal
  /** A second Manual mark says nothing the first does not: `amendMark` says it again. */
  | { readonly kind: "already-marked"; readonly item: ItemId };

/** Only a Manual mark is amended: a delivery is withdrawn instead. */
export type AmendMarkRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-a-mark"; readonly record: RoutingRecordId }
  | NamedDestinationRefusal;

type UserTarget = Extract<RoutingTarget, { kind: "user" }>;

/** There is nothing to reach, so the record is born delivered and no delivery is attempted. */
export function markProcessed(
  ports: PoolPorts,
  id: ItemId,
  mark: ManualMark = {},
): Promise<Result<RoutingRecord, RoutingRefusal>> {
  return ports.store.transaction((tx) => marking(ports, tx, id, mark));
}

/**
 * A mark in a batch. Sent again, the batch answers the mark it made the first
 * time; an item another mark already holds is skipped, so a batch never marks
 * an item twice.
 */
export function markInBatch(
  ports: PoolPorts,
  id: ItemId,
  mark: ManualMark,
  batch: BatchId,
): Promise<Result<BatchMark, RoutingRefusal>> {
  return ports.store.transaction(async (tx) => {
    const made = await tx.markByBatch(id, batch);
    if (made !== undefined) return ok({ record: made });

    const result = await marking(ports, tx, id, mark, batch);
    if (result.kind === "ok") return ok({ record: result.value });
    return result.refusal.kind === "already-marked"
      ? ok({ skipped: true })
      : refused(result.refusal);
  });
}

export type BatchMark =
  { readonly record: RoutingRecord } | { readonly skipped: true };

async function marking(
  ports: PoolPorts,
  tx: PoolTx,
  id: ItemId,
  mark: ManualMark,
  batch?: BatchId,
): Promise<Result<RoutingRecord, RoutingRefusal>> {
  const item = await tx.item(id);
  if (item === undefined) return refused({ kind: "no-such-item", item: id });

  const held = await tx.routingRecords(id);
  if (held.some((record) => record.target.kind === "user")) {
    return refused({ kind: "already-marked", item: id });
  }

  const named = await namedRefusal(tx, mark);
  if (named !== undefined) return refused(named);

  const at = ports.clock.now();
  const target = userTarget(mark);
  const record: RoutingRecord = {
    id: ports.ids.next<RoutingRecordId>(),
    item: id,
    target,
    state: "delivered",
    at,
  };

  await tx.insertRoutingRecord(record, batch);
  await enqueueMirrorWrite(ports, tx, { kind: "item", item: id }, at);
  await recordAction(ports, tx, {
    kind: "routed",
    subject: id,
    ...(batch === undefined ? {} : { batch }),
    // Nothing but a person routes, so there is no attribution to take.
    by: { kind: "person" },
    at,
    detail: { record: record.id, target: target.kind, ...markDetail(target) },
  });

  return ok(record);
}

export function amendMark(
  ports: PoolPorts,
  id: RoutingRecordId,
  mark: ManualMark,
): Promise<Result<RoutingRecord, AmendMarkRefusal>> {
  return ports.store.transaction(async (tx) => {
    const record = await tx.routingRecord(id);
    if (record === undefined) {
      return refused({ kind: "no-such-record", record: id });
    }
    const was = record.target;
    if (was.kind !== "user") {
      return refused({ kind: "not-a-mark", record: id });
    }

    // A mark already naming a destination retired since still has its note amended.
    const kept = destinationOf(was);
    const named = await namedRefusal(tx, mark, kept);
    if (named !== undefined) return refused(named);

    const at = ports.clock.now();
    const target = userTarget(mark);
    await tx.amendManualMark(id, target);
    await enqueueMirrorWrite(
      ports,
      tx,
      { kind: "item", item: record.item },
      at,
    );
    await recordAction(ports, tx, {
      kind: "mark-amended",
      subject: record.item,
      by: { kind: "person" },
      at,
      detail: { record: id, ...markDetail(target), was: markDetail(was) },
    });

    return ok<RoutingRecord, AmendMarkRefusal>({ ...record, target });
  });
}

export function markWords(
  ports: PoolPorts,
  by?: PickKey,
): Promise<RememberedAnswer> {
  return ports.store.markWords(ranking(ports, by));
}

export function recordsFor(
  ports: PoolPorts,
  id: ItemId,
): Promise<readonly RoutingRecord[]> {
  return ports.store.routingRecords(id);
}

function userTarget(mark: ManualMark): UserTarget {
  return {
    kind: "user",
    ...(mark.place === undefined ? {} : { place: mark.place }),
    ...(mark.note === undefined ? {} : { note: mark.note }),
  };
}

function destinationOf(mark: ManualMark): DestinationId | undefined {
  return mark.place !== undefined && "destination" in mark.place
    ? mark.place.destination
    : undefined;
}

async function namedRefusal(
  tx: PoolTx,
  mark: ManualMark,
  kept?: DestinationId,
): Promise<NamedDestinationRefusal | undefined> {
  const named = destinationOf(mark);
  if (named === undefined) return undefined;

  const destination = await tx.destination(named);
  if (destination === undefined) {
    return { kind: "unknown-destination", destination: named };
  }
  if (destination.retiredAt !== undefined && named !== kept) {
    return { kind: "destination-retired", destination: named };
  }
  return undefined;
}

/** What a mark said, for an entry that has to say it after the mark is amended. */
function markDetail(target: UserTarget): JsonObject {
  return {
    ...(target.place === undefined ? {} : { place: { ...target.place } }),
    ...(target.note === undefined ? {} : { note: target.note }),
  };
}
