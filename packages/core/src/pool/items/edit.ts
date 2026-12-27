import { recordAction } from "../actions";
import { headOf, keptWord, lineSourceOf } from "./lines";
import { enqueueMirrorWrite } from "../mirror/mirror";
import { checkAssets, checkPayload, samePayload } from "./payload";
import { triggersAmong } from "./tags";
import { ok, refused } from "#utils/result";
import type { PoolConfig } from "#types/api/config";
import type { Agent } from "#types/domain/agent";
import type { PoolPorts, PoolTx } from "#types/api/ports";
import type { SubjectRefusal } from "#types/api/refusal";
import type { EditEnvelope } from "#types/domain/capture";
import type { AssetId, ItemId, PayloadTypeName } from "#types/domain/ids";
import type { EditOutcome, Item } from "#types/domain/item";
import type { Payload } from "#types/domain/payload";
import type { SchemaIssue } from "#types/json";
import type { Result } from "#types/result";

/**
 * Everything a capture's payload is refused for, less `unknown-payload-type`: the
 * type an edit carries is the item's own, and one that differs is a change.
 */
export type EditRefusal =
  | SubjectRefusal
  | {
      readonly kind: "payload-invalid";
      readonly issues: readonly SchemaIssue[];
    }
  | { readonly kind: "payload-type-changed"; readonly from: PayloadTypeName }
  | { readonly kind: "unknown-asset"; readonly asset: AssetId }
  /** The envelope's identity already names an item that is not a revision of this one. */
  | { readonly kind: "source-item-changed"; readonly existing: ItemId }
  /** The item has been revised or continued since, and only the head of a line is revised. */
  | { readonly kind: "not-head"; readonly head: ItemId };

type EditResult = Result<EditOutcome, EditRefusal>;

export function edit(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  envelope: EditEnvelope,
  by: Agent,
): Promise<EditResult> {
  return ports.store.transaction(async (tx) => {
    const item = await tx.item(id);
    if (item === undefined) return refused({ kind: "no-such-item", item: id });

    const invalid = await validate(config, ports, tx, item, envelope.payload);
    if (invalid !== undefined) return refused(invalid);

    const bySource = envelope.source === (await lineSourceOf(tx, item));

    return (await sealed(tx, item))
      ? revise(ports, tx, item, envelope, bySource, by)
      : amend(ports, tx, item, envelope.payload, bySource, by);
  });
}

async function validate(
  config: PoolConfig,
  ports: PoolPorts,
  tx: PoolTx,
  item: Item,
  payload: Payload,
): Promise<EditRefusal | undefined> {
  if (payload.type !== item.payload.type) {
    return { kind: "payload-type-changed", from: item.payload.type };
  }

  const invalid = checkPayload(config, ports, payload);
  // A host that has dropped the type since the capture leaves no schema to check
  // against, which an edit keeping the type the pool holds is not where to catch.
  if (invalid !== undefined && invalid.kind !== "unknown-payload-type") {
    return invalid;
  }

  return checkAssets(tx, payload);
}

/**
 * Something could have left, or the person declared themselves done with it.
 * A reservation nothing has tried yet has sent nothing, so what it delivers is
 * whatever the item says when it is first tried.
 */
async function sealed(tx: PoolTx, item: Item): Promise<boolean> {
  if (item.archived !== undefined) return true;
  if (item.revisedInto.length > 0) return true;

  for (const record of await tx.routingRecords(item.id)) {
    if (record.withdrawnAt !== undefined) continue;
    if (record.state !== "pending") return true;
    if (!(await tx.deliveryUntried(record.id))) return true;
  }
  return false;
}

async function amend(
  ports: PoolPorts,
  tx: PoolTx,
  item: Item,
  payload: Payload,
  bySource: boolean,
  by: Agent,
): Promise<EditResult> {
  const at = ports.clock.now();
  const amended = await tx.amendItem(
    item.id,
    payload,
    at,
    keptWord(item, payload, bySource),
  );

  await enqueueMirrorWrite(ports, tx, { kind: "item", item: item.id }, at);
  await recordAction(ports, tx, {
    kind: "amended",
    subject: item.id,
    by,
    at,
    detail: {},
  });

  return ok({ kind: "amended", item: amended });
}

async function revise(
  ports: PoolPorts,
  tx: PoolTx,
  item: Item,
  envelope: EditEnvelope,
  bySource: boolean,
  by: Agent,
): Promise<EditResult> {
  const replayed = await tx.itemBySourceIdentity(
    envelope.source,
    envelope.sourceItemId,
  );
  if (replayed !== undefined) {
    // Same identity, same words: the resend of an edit already made. Different
    // words under a taken identity is capture's refusal, not a second revision.
    const replay =
      replayed.revisionOf === item.id &&
      samePayload(replayed.payload, envelope.payload);

    return replay
      ? ok({ kind: "revised", revision: replayed, revisionOf: item.id })
      : refused({ kind: "source-item-changed", existing: replayed.id });
  }

  // Revising anything behind the head would fork the line.
  const head = await headOf(tx, item);
  if (head.id !== item.id) return refused({ kind: "not-head", head: head.id });

  const at = ports.clock.now();
  const triggers = await triggersAmong(tx, item.tags);
  const word = keptWord(item, envelope.payload, bySource);
  const revision = await tx.insertItem({
    id: ports.ids.next<ItemId>(),
    source: envelope.source,
    sourceItemId: envelope.sourceItemId,
    payload: envelope.payload,
    // A trigger tag says what filed the item it is on, which a revision is not.
    tags: item.tags.filter((tag) => !triggers.includes(tag.name)),
    createdAt: at,
    revisionOf: item.id,
    ...(word === undefined ? {} : { sourceWord: word }),
    // Archive state and routing records stay behind: a revision starts unprocessed.
  });

  // The item it came from moved too: being revised took it out of the queue.
  await enqueueMirrorWrite(ports, tx, { kind: "item", item: revision.id }, at);
  await enqueueMirrorWrite(ports, tx, { kind: "item", item: item.id }, at);

  await recordAction(ports, tx, {
    kind: "revised",
    subject: item.id,
    by,
    at,
    detail: { revision: revision.id },
  });

  return ok({ kind: "revised", revision, revisionOf: item.id });
}
