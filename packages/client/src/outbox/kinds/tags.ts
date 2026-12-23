import { answered, type Api } from "#api/http";
import type { Item, SuppliedArguments, Tag } from "#api/types";
import { unchanged, type Applied } from "#state/applied";
import { cached, type ClientState } from "#state/cache";
import { placed } from "#state/pages";
import { replacing, type Handler, type Settlement } from "../handler";
import type { Operation } from "../operations";

function sameTag(one: { tag: string }, other: Operation): boolean {
  return "tag" in other && one.tag === other.tag;
}

function sameItemAndTag(
  operation: { readonly item: string; readonly tag: string },
  item: string,
  tag: string,
): boolean {
  return operation.item === item && operation.tag === tag;
}

/**
 * Classification never moves an item within a page, but it decides which
 * filtered pages hold one. The undo reverses this one tag alone, so a refusal
 * leaves whatever else was drawn on the item since.
 */
function reclassified(
  state: ClientState,
  item: string,
  tags: (held: readonly Tag[]) => readonly Tag[],
  back: (held: readonly Tag[]) => readonly Tag[],
): Applied {
  const previous = state.items.get(item);
  if (previous === undefined) return unchanged(state);

  const changed: Item = { ...previous, tags: [...tags(previous.tags ?? [])] };

  return {
    state: placed({ ...state, items: cached(state, [changed]) }, [item]),
    undo: (current) => {
      const held = current.items.get(item);
      return held === undefined
        ? current
        : placed(
            {
              ...current,
              items: cached(current, [
                { ...held, tags: [...back(held.tags ?? [])] },
              ]),
            },
            [item],
          );
    },
  };
}

function send(
  api: Api,
  half: "tag" | "untag",
  item: string,
  tag: string,
  supplied?: SuppliedArguments,
): Promise<Settlement> {
  return answered(
    half === "tag"
      ? api.POST("/v1/items/{id}/tag", {
          params: { path: { id: item } },
          body: supplied === undefined ? { tag } : { tag, arguments: supplied },
        })
      : api.POST("/v1/items/{id}/untag", {
          params: { path: { id: item } },
          body: { tag },
        }),
  ).then(replacing);
}

function tagged(
  state: ClientState,
  operation: { readonly item: string; readonly tag: string },
  at: string,
): Applied {
  const had = (state.items.get(operation.item)?.tags ?? []).some(
    (each) => each.name === operation.tag,
  );
  return reclassified(
    state,
    operation.item,
    (held) =>
      held.some((each) => each.name === operation.tag)
        ? held
        : [
            ...held,
            { name: operation.tag, by: { kind: "person" }, addedAt: at },
          ],
    (held) => (had ? held : held.filter((each) => each.name !== operation.tag)),
  );
}

function untagging(
  state: ClientState,
  operation: { readonly item: string; readonly tag: string },
): Applied {
  const before = state.items.get(operation.item)?.tags ?? [];
  const was = before.findIndex((each) => each.name === operation.tag);
  const taken = before[was];
  return reclassified(
    state,
    operation.item,
    (held) => held.filter((each) => each.name !== operation.tag),
    (held) =>
      taken === undefined || held.some((each) => each.name === operation.tag)
        ? held
        : held.toSpliced(Math.min(was, held.length), 0, taken),
  );
}

export const tag: Handler<"tag"> = {
  targets: (operation) => [operation.item],
  opposedBy: "untag",
  conflicts: sameTag,
  classifies: () => true,
  reclassifies: sameItemAndTag,
  revises: () => [],

  apply: tagged,

  send: ({ api }, operation) =>
    send(api, "tag", operation.item, operation.tag, operation.arguments),
};

export const untag: Handler<"untag"> = {
  targets: (operation) => [operation.item],
  opposedBy: "tag",
  conflicts: sameTag,
  classifies: () => true,
  reclassifies: sameItemAndTag,
  revises: () => [],

  apply: untagging,

  send: ({ api }, operation) =>
    send(api, "untag", operation.item, operation.tag),
};
