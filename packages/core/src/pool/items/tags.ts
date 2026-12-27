import { recordAction } from "../actions";
import { enqueueMirrorWrite } from "../mirror/mirror";
import { alreadyApplied, fire, firingFor } from "../templates/fire";
import { ok, refused } from "#utils/result";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts, PoolReads, PoolTx } from "#types/api/ports";
import type { SubjectRefusal } from "#types/api/refusal";
import type { TagAgent } from "#types/domain/agent";
import type {
  BatchId,
  ItemId,
  RoutingRecordId,
  RoutingTemplateId,
  TagName,
} from "#types/domain/ids";
import type { Item, Tag } from "#types/domain/item";
import { TRIGGER_TAG_NAMESPACE } from "#types/domain/template";
import type {
  RoutingTemplate,
  SuppliedArguments,
} from "#types/domain/template";
import type { Result } from "#types/result";
import type { Firing } from "../templates/fire";

/**
 * What a tag or an untag did. `changed` is false where it was absorbed: the
 * item already carried the tag, or did not. `fired` is the reservation a
 * trigger tag made, where it made one.
 */
export type Tagged = {
  readonly item: Item;
  readonly changed: boolean;
  readonly fired?: RoutingRecordId;
};

export type Tagging = {
  readonly signal?: AbortSignal;
  /** Values for the asked arguments of the template the tag fires. */
  readonly arguments?: SuppliedArguments;
  readonly batch?: BatchId;
};

export type TagRefusal =
  | SubjectRefusal
  | { readonly kind: "tag-invalid"; readonly tag: string }
  /**
   * The tag is a trigger tag and its template could not route: nothing is
   * written and the tag does not land. A tag that filed nothing would be spent
   * — re-applying it is a no-op — and the person is the only one who can go and
   * fix what the template says. A destination that merely could not be reached
   * is not this: that is the delivery's business, and the reservation waits.
   */
  | {
      readonly kind: "trigger-refused";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
      readonly detail: string;
    }
  /**
   * The tag filed this item and what it filed still stands, so it is not the
   * person's to take off: putting it back would file a second copy rather than
   * undo the first. Cancelling the record is the way back, and it gives the tag
   * with it. Only `/untag` can raise this.
   */
  | {
      readonly kind: "trigger-tag-held";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
      readonly record: RoutingRecordId;
    };

export type TaggingRefusal = Exclude<
  TagRefusal,
  { readonly kind: "trigger-tag-held" }
>;

export type UntaggingRefusal = Exclude<
  TagRefusal,
  { readonly kind: "trigger-refused" }
>;

type TagResult = Result<Tagged, TaggingRefusal>;

/**
 * Trimmed here rather than at a caller, because absorbing a tag the item already
 * carries is a comparison against what is stored: normalise anywhere else and
 * `" kind/quote"` writes a second tag beside `"kind/quote"`.
 */
export function normalised(name: TagName): TagName | undefined {
  const trimmed = name.trim() as TagName;
  return trimmed === "" ? undefined : trimmed;
}

/** Of these tags, the ones a template declares: the trigger tags, and not merely the namespace. */
export async function triggersAmong(
  reads: PoolReads,
  tags: readonly Tag[],
): Promise<TagName[]> {
  const triggers: TagName[] = [];
  for (const held of tags) {
    if (!held.name.startsWith(TRIGGER_TAG_NAMESPACE)) continue;
    if ((await reads.routingTemplateByTriggerTag(held.name)) !== undefined) {
      triggers.push(held.name);
    }
  }
  return triggers;
}

/**
 * `content_updated_at` is untouched, so a tagged item keeps its place in the
 * queue — unless a template fires, which takes it out of the queue by reserving.
 *
 * Firing is on the **tagging**: the work is done here and nowhere else, so an
 * absorbed re-tag fires nothing, and a tag drained from an outbox fires by
 * arriving on this path like any other.
 */
export async function tag(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  name: TagName,
  by: TagAgent,
  options: Tagging = {},
): Promise<TagResult> {
  const tag = normalised(name);
  if (tag === undefined) return refused({ kind: "tag-invalid", tag: name });

  return (
    (await tagOnce(config, ports, id, tag, by, options, false)) ??
    (await tagOnce(config, ports, id, tag, by, options, true))
  );
}

/** `undefined` when what let the firing be skipped is gone, which a firing worked out never is. */
async function tagOnce(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  tag: TagName,
  by: TagAgent,
  options: Tagging,
  firingRequired: true,
): Promise<TagResult>;
async function tagOnce(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  tag: TagName,
  by: TagAgent,
  options: Tagging,
  firingRequired: boolean,
): Promise<TagResult | undefined>;
async function tagOnce(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  tag: TagName,
  by: TagAgent,
  options: Tagging,
  firingRequired: boolean,
): Promise<TagResult | undefined> {
  const trigger = await triggerFor(
    config,
    ports,
    id,
    tag,
    options,
    firingRequired,
  );
  return ports.store.transaction(async (tx) => {
    const item = await tx.item(id);
    if (item === undefined) return refused({ kind: "no-such-item", item: id });

    // The first attribution stands, and nothing changed to log or to mirror.
    if (item.tags.some((held) => held.name === tag)) {
      return ok({ item, changed: false });
    }

    // A decision this template already made stands, so the tag is classification
    // and nothing more: it was spent on the copy that is already there, and
    // firing again would file a second one.
    const decided =
      trigger !== undefined &&
      (await alreadyApplied(tx, id, trigger.template.id)) !== undefined;

    // The firing was skipped on a reading that no longer holds: the record was
    // withdrawn, or the tag came off. Written now, the tag would file nothing,
    // so nothing is written and the tag goes round again with the firing.
    if (trigger !== undefined && trigger.firing === undefined && !decided) {
      return undefined;
    }

    // Refused only on this reading: a tag absorbed or spent since the firing
    // was worked out has nothing left to refuse.
    if (trigger?.firing?.kind === "refused" && !decided) {
      return refused({
        kind: "trigger-refused",
        tag,
        template: trigger.template.id,
        detail: trigger.firing.detail,
      });
    }

    const at = ports.clock.now();
    const tagged = await tx.addTag(id, { name: tag, by, addedAt: at });

    let answer = tagged;
    let fired: RoutingRecordId | undefined;
    if (trigger?.firing?.kind === "fires" && !decided) {
      fired = trigger.firing.record.id;
      await fire(
        config,
        ports,
        tx,
        trigger.firing.record,
        tag,
        trigger.template,
        options.batch,
      );
      // Read again, so the answer carries the reservation `addTag` came back without.
      answer = (await tx.item(id)) ?? tagged;
    }

    await enqueueMirrorWrite(ports, tx, { kind: "item", item: id }, at);
    await recordAction(ports, tx, {
      kind: "tagged",
      subject: id,
      ...(options.batch === undefined ? {} : { batch: options.batch }),
      by,
      at,
      detail: { tag },
    });

    return ok({
      item: answer,
      changed: true,
      ...(fired === undefined ? {} : { fired }),
    });
  });
}

/**
 * A trigger tag that filed the item is **not the person's to take off** while
 * what it filed still stands. It is one keystroke away from every ordinary tag
 * in the same chooser, and taking it and putting it back would file a second
 * copy rather than undo the first. The way back from a decision is to cancel
 * it, which removes the reservation and gives the tag with it.
 */
export async function untag(
  ports: PoolPorts,
  id: ItemId,
  name: TagName,
  by: TagAgent,
  batch?: BatchId,
): Promise<Result<Tagged, UntaggingRefusal>> {
  const tag = normalised(name);
  if (tag === undefined) return refused({ kind: "tag-invalid", tag: name });

  return ports.store.transaction(async (tx) => {
    const item = await tx.item(id);
    if (item === undefined) return refused({ kind: "no-such-item", item: id });

    if (!item.tags.some((held) => held.name === tag)) {
      return ok({ item, changed: false });
    }

    const held = await filed(tx, id, tag);
    if (held !== undefined) return refused(held);

    const at = ports.clock.now();
    const untagged = await tx.removeTag(id, tag);

    await enqueueMirrorWrite(ports, tx, { kind: "item", item: id }, at);
    await recordAction(ports, tx, {
      kind: "untagged",
      subject: id,
      ...(batch === undefined ? {} : { batch }),
      by,
      at,
      detail: { tag },
    });

    return ok({ item: untagged, changed: true });
  });
}

/**
 * What this tag filed that has not been called off, where the tag is a trigger
 * at all. An ordinary tag costs no read: nothing outside the namespace can have
 * filed anything.
 */
async function filed(
  tx: PoolTx,
  id: ItemId,
  tag: TagName,
): Promise<Extract<TagRefusal, { kind: "trigger-tag-held" }> | undefined> {
  if (!tag.startsWith(TRIGGER_TAG_NAMESPACE)) return undefined;

  const template = await tx.routingTemplateByTriggerTag(tag);
  if (template === undefined) return undefined;

  const record = await alreadyApplied(tx, id, template.id);
  if (record === undefined) return undefined;

  return {
    kind: "trigger-tag-held",
    tag,
    template: template.id,
    record: record.id,
  };
}

/**
 * What this tag would fire, worked out before the transaction opens. Nothing
 * outside the reserved namespace can claim a template, so an ordinary tag costs
 * no read at all.
 *
 * Without a `firing`, the item carried the tag or the template had decided it
 * when it was read, and nothing the firing would need is checked.
 *
 * The item is read twice — here and again inside the transaction — and only the
 * second reading decides. This one is for the expansion, which needs the
 * capture; a tag that arrives in between is absorbed there, and the reservation
 * worked out here is simply dropped.
 */
async function triggerFor(
  config: PoolConfig,
  ports: PoolPorts,
  id: ItemId,
  tag: TagName,
  options: Tagging,
  firingRequired: boolean,
): Promise<{ template: RoutingTemplate; firing?: Firing } | undefined> {
  if (!tag.startsWith(TRIGGER_TAG_NAMESPACE)) return undefined;

  const template = await ports.store.routingTemplateByTriggerTag(tag);
  if (template === undefined) return undefined;

  const item = await ports.store.item(id);
  if (item === undefined) return undefined;
  if (
    !firingRequired &&
    (item.tags.some((held) => held.name === tag) ||
      (await alreadyApplied(ports.store, id, template.id)) !== undefined)
  ) {
    return { template };
  }

  return {
    template,
    firing: await firingFor(
      config,
      ports,
      item,
      template,
      options.arguments,
      options.signal,
    ),
  };
}
