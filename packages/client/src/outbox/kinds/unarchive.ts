import { answered } from "#api/http";
import { unchanged, type Applied } from "#state/applied";
import type { ItemId } from "#api/types";
import { cached, type ClientState } from "#state/cache";
import { placed } from "#state/pages";
import { replacing, type Handler } from "../handler";

function unarchiving(
  state: ClientState,
  operation: { readonly item: ItemId },
): Applied {
  const previous = state.items.get(operation.item);
  if (previous === undefined) return unchanged(state);

  const { archived: _archived, ...alive } = previous;

  return {
    state: placed({ ...state, items: cached(state, [alive]) }, [
      operation.item,
    ]),
    // Only the archive goes back: what was drawn on the item since is not
    // this undo's to discard.
    undo: (current) => {
      const held = current.items.get(operation.item);
      const back =
        held === undefined || held.archived !== undefined
          ? (held ?? previous)
          : {
              ...held,
              ...(previous.archived === undefined
                ? {}
                : { archived: previous.archived }),
            };
      return placed({ ...current, items: cached(current, [back]) }, [
        operation.item,
      ]);
    },
  };
}

export const unarchive: Handler<"unarchive"> = {
  targets: (operation) => [operation.item],
  opposedBy: "archive",
  classification: () => [],
  revises: () => [],
  assets: () => [],

  apply: unarchiving,
  redraw: unarchiving,

  async send({ api }, operation) {
    return replacing(
      await answered(
        api.POST("/v1/items/{id}/unarchive", {
          params: { path: { id: operation.item } },
          body: {},
        }),
      ),
    );
  },
};
