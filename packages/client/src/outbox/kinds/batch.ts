import { answered } from "#api/http";
import type { ItemId } from "#api/types";
import { unchanged, type Applied, type Undo } from "#state/applied";
import { withBatch, withoutBatch } from "#state/batches";
import { settle, type ClientState } from "#state/cache";
import type { Handler } from "../handler";
import type { Operation } from "../operations";
import { archive } from "./archive";
import { tag, untag } from "./tags";
import { unarchive } from "./unarchive";

type Batched = Extract<Operation, { kind: "batch" }>;

function each(
  operation: Batched,
  at: string,
): (current: ClientState, item: ItemId) => Applied {
  const { action } = operation;
  switch (action.kind) {
    case "tag":
      return (current, item) =>
        tag.apply(current, { kind: "tag", item, tag: action.tag }, at);
    case "untag":
      return (current, item) =>
        untag.apply(current, { kind: "untag", item, tag: action.tag }, at);
    case "archive":
      return (current, item) =>
        archive.apply(
          current,
          {
            kind: "archive",
            item,
            ...(action.reason === undefined ? {} : { reason: action.reason }),
          },
          at,
        );
    case "unarchive":
      return (current, item) =>
        unarchive.apply(current, { kind: "unarchive", item }, at);
    case "mark":
      return (current) => unchanged(current);
  }
}

/**
 * `items` drawn as each one's own operation would be, each one's undo kept
 * beside those already held for the rest.
 */
function drawnOn(
  state: ClientState,
  operation: Batched,
  at: string,
  items: readonly ItemId[],
  held: ReadonlyMap<ItemId, Undo>,
): Applied {
  const one = each(operation, at);
  const parts = new Map(held);
  let current = state;

  for (const item of items) {
    const applied = one(current, item);
    current = applied.state;
    parts.set(item, applied.undo);
  }

  return {
    state: current,
    parts,
    undo: (later) =>
      withoutBatch(
        operation.items.reduceRight(
          (now, item) => parts.get(item)?.(now) ?? now,
          later,
        ),
        operation.batch,
      ),
  };
}

/**
 * Drawn as each item's own operation would be; a mark, which the pool can
 * refuse for the place it names, is drawn once answered. What the pool answers
 * replaces all of it at once: every guess is taken back and every item the
 * pool returned is put in its place, so an item it refused is left as it was.
 */
export const batch: Handler<"batch"> = {
  targets: (operation) => operation.items,
  classification: ({ action, items }) =>
    action.kind === "tag" || action.kind === "untag"
      ? items.map((item) => ({ item, tag: action.tag }))
      : [],
  revises: () => [],
  assets: () => [],

  apply(state, operation, at) {
    return drawnOn(
      withBatch(state, {
        id: operation.batch,
        action: operation.action,
        items: operation.items,
      }),
      operation,
      at,
      operation.items,
      new Map(),
    );
  },

  redraw(state, operation, at, items, drawn) {
    return drawnOn(
      state,
      operation,
      at,
      operation.items.filter((item) => items.includes(item)),
      drawn?.parts ?? new Map(),
    );
  },

  async send({ api }, operation) {
    const answer = await answered(
      api.POST("/v1/batches", {
        body: {
          batch: operation.batch,
          items: [...operation.items],
          action: operation.action,
        },
      }),
    );

    return (state, revert) => {
      const settled = settle(
        revert(state),
        answer.values.flatMap((outcome) =>
          outcome.outcome === "refused" ? [] : [outcome.item],
        ),
      );
      return withBatch(settled, {
        id: operation.batch,
        action: operation.action,
        items: operation.items,
        outcomes: answer.values,
      });
    };
  },
};
