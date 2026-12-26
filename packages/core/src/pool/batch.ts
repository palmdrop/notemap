import * as archiving from "./archive";
import * as routing from "./routing";
import * as tagging from "./tags";
import type { PoolConfig } from "#types/api/config";
import type { BatchAction, BatchOutcome, Tagged } from "#types/api/pool";
import type { PoolPorts } from "#types/api/ports";
import type {
  ArchiveRefusal,
  RoutingRefusal,
  TagRefusal,
} from "#types/api/refusal";
import type {
  BatchId,
  ItemId,
  RoutingRecordId,
  TagName,
} from "#types/domain/ids";
import type { Item } from "#types/domain/item";
import type { ManualMark, RoutingRecord } from "#types/domain/routing";
import { TRIGGER_TAG_NAMESPACE } from "#types/domain/template";
import type { SuppliedArguments } from "#types/domain/template";
import type { Result } from "#types/result";

/** The per-item calls a batch is made of. */
export type BatchSteps = {
  readonly tag: (
    id: ItemId,
    tag: TagName,
    batch: BatchId,
    supplied?: SuppliedArguments,
  ) => Promise<Result<Tagged, TagRefusal>>;
  readonly untag: (
    id: ItemId,
    tag: TagName,
    batch: BatchId,
  ) => Promise<Result<Tagged, TagRefusal>>;
  readonly archive: (
    id: ItemId,
    reason: string | undefined,
    batch: BatchId,
  ) => Promise<Result<Item, ArchiveRefusal>>;
  readonly unarchive: (
    id: ItemId,
    batch: BatchId,
  ) => Promise<Result<Item, ArchiveRefusal>>;
  readonly mark: (
    id: ItemId,
    mark: ManualMark,
    batch: BatchId,
  ) => Promise<Result<RoutingRecord, RoutingRefusal>>;
  /** The mark this batch made on the item and that still stands, where it made one. */
  readonly markedBy: (
    id: ItemId,
    batch: BatchId,
  ) => Promise<RoutingRecordId | undefined>;
  /** Whether the item already holds a Manual mark, which one item takes once. */
  readonly byHand: (id: ItemId) => Promise<boolean>;
  readonly item: (id: ItemId) => Promise<Item | undefined>;
  /** Whether the tag is one a template declares. */
  readonly triggers: (tag: TagName) => Promise<boolean>;
  /** The record this batch holds pending on the item, where it holds one. */
  readonly reservedBy: (
    id: ItemId,
    batch: BatchId,
  ) => Promise<RoutingRecordId | undefined>;
};

const PERSON = { kind: "person" } as const;

export function stepsOver(config: PoolConfig, ports: PoolPorts): BatchSteps {
  const { store } = ports;
  return {
    tag: (id, tag, batch, supplied) =>
      tagging.tag(config, ports, id, tag, PERSON, {
        batch,
        ...(supplied === undefined ? {} : { arguments: supplied }),
      }),
    untag: (id, tag, batch) => tagging.untag(ports, id, tag, PERSON, batch),
    archive: (id, reason, batch) => archiving.archive(ports, id, reason, batch),
    unarchive: (id, batch) => archiving.unarchive(ports, id, batch),
    mark: (id, mark, batch) => routing.markProcessed(ports, id, mark, batch),
    markedBy: async (id, batch) => {
      const made = await store.actions(
        { item: id, batch, kinds: ["routed"] },
        { limit: 1, order: "newest-first" },
      );
      const record = made.values[0]?.detail["record"];
      if (typeof record !== "string") return undefined;
      const standing = await store.routingRecord(record as RoutingRecordId);
      return standing === undefined ? undefined : standing.id;
    },
    byHand: async (id) =>
      (await store.routingRecords(id)).some(
        (record) => record.target.kind === "user",
      ),
    item: (id) => store.item(id),
    triggers: async (tag) => {
      const name = tagging.normalised(tag);
      return (
        name !== undefined &&
        name.startsWith(TRIGGER_TAG_NAMESPACE) &&
        (await store.routingTemplateByTriggerTag(name)) !== undefined
      );
    },
    reservedBy: async (id, batch) =>
      (await store.routingRecords(id)).find(
        (record) =>
          record.state === "pending" && record.applied?.batch === batch,
      )?.id,
  };
}

export async function runBatch(
  steps: BatchSteps,
  batch: BatchId,
  items: readonly ItemId[],
  action: BatchAction,
): Promise<readonly BatchOutcome[]> {
  const fires = action.kind === "tag" && (await steps.triggers(action.tag));

  const outcomes: BatchOutcome[] = [];
  for (const id of new Set(items)) {
    outcomes.push(
      action.kind === "tag"
        ? await tagged(steps, id, batch, action, fires)
        : action.kind === "mark"
          ? await marked(steps, id, batch, action)
          : action.kind === "untag"
            ? await untagged(steps, id, batch, action.tag)
            : action.kind === "archive"
              ? await settled(
                  steps,
                  id,
                  await steps.archive(id, action.reason, batch),
                  "archived",
                  "already-archived",
                )
              : await settled(
                  steps,
                  id,
                  await steps.unarchive(id, batch),
                  "unarchived",
                  "not-archived",
                ),
    );
  }
  return outcomes;
}

async function tagged(
  steps: BatchSteps,
  id: ItemId,
  batch: BatchId,
  action: Extract<BatchAction, { kind: "tag" }>,
  fires: boolean,
): Promise<BatchOutcome> {
  const result = await steps.tag(id, action.tag, batch, action.arguments);
  if (result.kind === "refused") {
    return { id, outcome: "refused", refusal: result.refusal };
  }

  const { item, changed, fired } = result.value;
  if (!fires) return { id, outcome: changed ? "tagged" : "skipped", item };

  // Sent again, the batch finds the tag already carried and what it reserved
  // the first time, which is still the batch's to call off.
  const record =
    fired ?? (changed ? undefined : await steps.reservedBy(id, batch));
  return record === undefined
    ? { id, outcome: "skipped", item }
    : { id, outcome: "reserved", record, item };
}

/**
 * Sent again, the batch finds the mark it made the first time rather than
 * marking the item twice. One marked by hand already is skipped.
 */
async function marked(
  steps: BatchSteps,
  id: ItemId,
  batch: BatchId,
  action: Extract<BatchAction, { kind: "mark" }>,
): Promise<BatchOutcome> {
  const earlier = await steps.markedBy(id, batch);
  if (earlier !== undefined) {
    const item = await steps.item(id);
    if (item !== undefined) {
      return { id, outcome: "marked", record: earlier, item };
    }
  }

  if (await steps.byHand(id)) {
    const item = await steps.item(id);
    if (item !== undefined) return { id, outcome: "skipped", item };
  }

  const { kind: _, ...mark } = action;
  const result = await steps.mark(id, mark, batch);
  if (result.kind === "refused") {
    return { id, outcome: "refused", refusal: result.refusal };
  }
  const item = await steps.item(id);
  if (item === undefined) {
    return {
      id,
      outcome: "refused",
      refusal: { kind: "no-such-item", item: id },
    };
  }
  return { id, outcome: "marked", record: result.value.id, item };
}

async function untagged(
  steps: BatchSteps,
  id: ItemId,
  batch: BatchId,
  tag: TagName,
): Promise<BatchOutcome> {
  const result = await steps.untag(id, tag, batch);
  if (result.kind === "refused") {
    return { id, outcome: "refused", refusal: result.refusal };
  }
  const { item, changed } = result.value;
  return { id, outcome: changed ? "untagged" : "skipped", item };
}

/** An item already as asked is what a resent batch finds: skipped, not refused. */
async function settled(
  steps: BatchSteps,
  id: ItemId,
  result: Result<Item, ArchiveRefusal>,
  done: "archived" | "unarchived",
  already: "already-archived" | "not-archived",
): Promise<BatchOutcome> {
  if (result.kind === "ok") return { id, outcome: done, item: result.value };
  if (result.refusal.kind === already) {
    const item = await steps.item(id);
    if (item !== undefined) return { id, outcome: "skipped", item };
  }
  return { id, outcome: "refused", refusal: result.refusal };
}
