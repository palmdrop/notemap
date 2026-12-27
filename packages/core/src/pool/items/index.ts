import * as archive from "./archive";
import { runBatch, stepsOver } from "./batch";
import { edit } from "./edit";
import * as tags from "./tags";
import type { ArchiveRefusal } from "./archive";
import type { BatchAction, BatchOutcome } from "./batch";
import type { EditRefusal } from "./edit";
import type { Tagged, Tagging, TaggingRefusal, UntaggingRefusal } from "./tags";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { Agent, TagAgent } from "#types/domain/agent";
import type { EditEnvelope } from "#types/domain/capture";
import type { BatchId, ItemId, TagName } from "#types/domain/ids";
import type { EditOutcome, Item } from "#types/domain/item";
import type { Result } from "#types/result";

export type { ArchiveRefusal } from "./archive";
export type { BatchAction, BatchOutcome } from "./batch";
export type { CaptureRefusal } from "./capture";
export type { EditRefusal } from "./edit";
export type {
  Tagged,
  Tagging,
  TaggingRefusal,
  TagRefusal,
  UntaggingRefusal,
} from "./tags";

export interface ItemsApi {
  get(id: ItemId): Promise<Item | undefined>;
  /** In the order asked, each once, leaving out an id the pool does not hold. */
  many(ids: readonly ItemId[]): Promise<readonly Item[]>;
  edit(
    id: ItemId,
    envelope: EditEnvelope,
    by: Agent,
  ): Promise<Result<EditOutcome, EditRefusal>>;
  /**
   * The signal is the caller's, for the same reason a capture's is: a trigger
   * tag asks the template's destination what it can do before anything is
   * written, and that is the one thing here that reaches off this machine.
   */
  tag(
    id: ItemId,
    tag: TagName,
    by: TagAgent,
    options?: Tagging,
  ): Promise<Result<Tagged, TaggingRefusal>>;
  untag(
    id: ItemId,
    tag: TagName,
    by: TagAgent,
    batch?: BatchId,
  ): Promise<Result<Tagged, UntaggingRefusal>>;
  archive(
    id: ItemId,
    reason?: string,
    batch?: BatchId,
  ): Promise<Result<Item, ArchiveRefusal>>;
  unarchive(id: ItemId, batch?: BatchId): Promise<Result<Item, ArchiveRefusal>>;
  /**
   * One thing done to many items, each in turn and each on its own: an item
   * lands or is refused without the others, and a batch that stops halfway has
   * done half. An id named twice is acted on once. Sent again, the batch
   * answers what landed as it stands.
   */
  batch(
    batch: BatchId,
    items: readonly ItemId[],
    action: BatchAction,
  ): Promise<readonly BatchOutcome[]>;
}

export function itemsApi(config: PoolConfig, ports: PoolPorts): ItemsApi {
  const { store } = ports;
  return {
    get: (id) => store.item(id),
    many: (ids) => store.items(ids),
    edit: (id, envelope, by) => edit(config, ports, id, envelope, by),
    tag: (id, name, by, options) =>
      tags.tag(config, ports, id, name, by, options),
    untag: (id, name, by, batch) => tags.untag(ports, id, name, by, batch),
    archive: (id, reason, batch) => archive.archive(ports, id, reason, batch),
    unarchive: (id, batch) => archive.unarchive(ports, id, batch),
    batch: (batch, items, action) =>
      runBatch(stepsOver(config, ports), batch, items, action),
  };
}
