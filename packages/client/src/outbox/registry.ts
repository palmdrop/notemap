import type { AssetId, ItemId } from "#api/types";
import type { Applied } from "#state/applied";
import type { ClientState } from "#state/cache";
import type { Handler, Landed, Sending } from "./handler";
import { archive } from "./kinds/archive";
import { batch } from "./kinds/batch";
import { capture } from "./kinds/capture";
import { edit } from "./kinds/edit";
import { tag, untag } from "./kinds/tags";
import { unarchive } from "./kinds/unarchive";
import type { Operation, OperationKind } from "./operations";

/**
 * Every kind the vocabulary declares answers here. The mapped type is the whole
 * point: a kind added to `Operation` without a handler stops the build, where a
 * switch with a default arm would have compiled and thrown at runtime instead.
 */
const HANDLERS: { readonly [K in OperationKind]: Handler<K> } = {
  capture,
  archive,
  unarchive,
  edit,
  tag,
  untag,
  batch,
};

/** The one place the narrowing is asserted; the table above is what is checked. */
function handlerFor(operation: Operation): Handler<OperationKind> {
  return HANDLERS[operation.kind] as Handler<OperationKind>;
}

export function targetsOf(operation: Operation): readonly ItemId[] {
  return handlerFor(operation).targets(operation);
}

function sameTargets(one: Operation, other: Operation): boolean {
  const theirs = targetsOf(other);
  const ours = targetsOf(one);
  return (
    ours.length === theirs.length && ours.every((id) => theirs.includes(id))
  );
}

/**
 * Two operations that undo each other on the same target. Everything else is
 * commutative and needs no clock: adding two tags in either order gives both.
 */
export function opposes(one: Operation, other: Operation): boolean {
  const handler = handlerFor(one);
  if (handler.opposedBy !== other.kind) return false;
  if (!sameTargets(one, other)) return false;

  return handler.conflicts?.(one, other) ?? true;
}

/** Whether landing it may change which tags are in use. */
export function classifies(operation: Operation): boolean {
  return handlerFor(operation).classification(operation).length > 0;
}

/** Whether it adds or takes off `tag` on `item`. */
export function reclassifies(
  operation: Operation,
  item: ItemId,
  tag: string,
): boolean {
  return handlerFor(operation)
    .classification(operation)
    .some((each) => each.item === item && each.tag === tag);
}

export function namedBy(operation: Operation): readonly AssetId[] {
  return handlerFor(operation).assets(operation);
}

export function revises(operation: Operation): readonly ItemId[] {
  return handlerFor(operation).revises(operation);
}

/**
 * Drawn again over an answer about `items`, with an undo that takes that answer
 * as its base, or nothing for a kind that is not drawn again.
 */
export function redrawOperation(
  state: ClientState,
  operation: Operation,
  at: string,
  items: readonly ItemId[],
  drawn?: Applied,
): Applied | undefined {
  const redraw = handlerFor(operation).redraw;
  return redraw === false
    ? undefined
    : redraw(state, operation, at, items, drawn);
}

export function applyOperation(
  state: ClientState,
  operation: Operation,
  at: string,
): Applied {
  return handlerFor(operation).apply(state, operation, at);
}

/**
 * Sends one operation and answers how the pool's reply replaces the guess the
 * client drew, and what it leaves to be sent next.
 */
export async function sendOperation(
  sending: Sending,
  operation: Operation,
): Promise<Landed> {
  const sent = await handlerFor(operation).send(sending, operation);
  return typeof sent === "function" ? { settle: sent, next: [] } : sent;
}
