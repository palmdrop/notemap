import type { ItemId } from "#api/types";
import { Unencodable } from "../errors";
import type { Applied } from "#state/applied";
import type { ClientState } from "#state/state";
import type { Handler, Landed, Sending } from "./handler";
import { archive } from "./kinds/archive";
import { batch } from "./kinds/batch";
import { capture } from "./kinds/capture";
import { acceptSuggestion, rejectSuggestion } from "./kinds/deferred";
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
  "accept-suggestion": acceptSuggestion,
  "reject-suggestion": rejectSuggestion,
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

/** Drawn again over an answer about `items`, with an undo that takes that answer as its base. */
export function redrawOperation(
  state: ClientState,
  operation: Operation,
  at: string,
  items: readonly ItemId[],
  drawn?: Applied,
): Applied {
  const redraw = handlerFor(operation).redraw;
  return redraw === undefined
    ? applyOperation(state, operation, at)
    : redraw(state, operation, at, items, drawn);
}

export function applyOperation(
  state: ClientState,
  operation: Operation,
  at: string,
): Applied {
  const apply = handlerFor(operation).apply;
  if (apply === undefined) throw new Unencodable(operation.kind);

  return apply(state, operation, at);
}

/**
 * Sends one operation and answers how the pool's reply replaces the guess the
 * client drew, and what it leaves to be sent next.
 */
export async function sendOperation(
  sending: Sending,
  operation: Operation,
): Promise<Landed> {
  const send = handlerFor(operation).send;
  if (send === undefined) throw new Unencodable(operation.kind);

  const sent = await send(sending, operation);
  return typeof sent === "function" ? { settle: sent, next: [] } : sent;
}
