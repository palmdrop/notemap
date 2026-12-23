import { answered } from "#api/http";
import type { Item, ItemId } from "#api/types";
import { unchanged, type Applied } from "#state/applied";
import { cached, type ClientState } from "#state/cache";
import { leaving, resorted, withIds } from "#state/pages";
import { sameFilter, unprocessed } from "#state/filters";
import { processedLater } from "#state/summaries";
import { replacing, type Handler } from "../handler";
import type { Operation } from "../operations";

function replaced(
  ids: readonly ItemId[],
  id: ItemId,
  at: number,
): readonly ItemId[] {
  if (at < 0 || ids.includes(id)) return ids;

  const where = Math.min(at, ids.length);
  return [...ids.slice(0, where), id, ...ids.slice(where)];
}

/**
 * The archive taken back off the copy held now, and nothing else: what was
 * drawn on the item since it was archived is not this undo's to discard.
 */
function unarchived(current: ClientState, previous: Item, drawn: Item): Item {
  const held = current.items.get(previous.id);
  if (held === undefined) return previous;

  const { archived, ...rest } = held;
  // By value: drawn again over a later answer, it is an equal copy.
  const ours =
    archived !== undefined &&
    archived.archivedAt === drawn.archived?.archivedAt &&
    archived.reason === drawn.archived.reason;
  const kept = ours ? previous.archived : archived;
  return {
    ...rest,
    ...(kept === undefined ? {} : { archived: kept }),
    processedAt:
      held.processedAt === drawn.processedAt
        ? previous.processedAt
        : held.processedAt,
  };
}

function archiving(
  state: ClientState,
  operation: Extract<Operation, { kind: "archive" }>,
  at: string,
): Applied {
  const previous = state.items.get(operation.item);
  if (previous === undefined) return unchanged(state);

  const { reason } = operation;
  const archived: Item = {
    ...processedLater(previous, at),
    archived: { archivedAt: at, ...(reason === undefined ? {} : { reason }) },
  };

  // The index, not the rank: the pool breaks ties on a key of its own, so
  // re-ranking a rolled-back item would shuffle it past its neighbours.
  const was = state.queue.ids.indexOf(operation.item);
  const filtered = state.filtered.queue;
  const wasFiltered = filtered?.ids.indexOf(operation.item) ?? -1;

  const restored = (current: ClientState): ClientState => {
    const undone = unarchived(current, previous, archived);
    // Still processed by something drawn since, a later archive among them.
    if (!unprocessed(undone)) {
      return resorted(
        { ...current, items: cached(current, [undone]) },
        operation.item,
      );
    }
    const held = current.filtered.queue;
    const back = {
      ...current,
      items: cached(current, [undone]),
      queue: withIds(
        current.queue,
        replaced(current.queue.ids, operation.item, was),
      ),
    };
    if (held === undefined || !sameFilter(held.filter, filtered?.filter)) {
      return resorted(back, operation.item);
    }
    return resorted(
      {
        ...back,
        filtered: {
          ...back.filtered,
          queue: withIds(held, replaced(held.ids, operation.item, wasFiltered)),
        },
      },
      operation.item,
    );
  };

  return {
    state: resorted(
      leaving(
        { ...state, items: cached(state, [archived]) },
        [operation.item],
        "queue",
      ),
      operation.item,
    ),
    undo: restored,
  };
}

export const archive: Handler<"archive"> = {
  targets: (operation) => [operation.item],
  opposedBy: "unarchive",
  classification: () => [],
  revises: () => [],
  assets: () => [],

  apply: archiving,
  redraw: archiving,

  async send({ api }, operation) {
    return replacing(
      await answered(
        api.POST("/v1/items/{id}/archive", {
          params: { path: { id: operation.item } },
          body:
            operation.reason === undefined ? {} : { reason: operation.reason },
        }),
      ),
    );
  },
};
