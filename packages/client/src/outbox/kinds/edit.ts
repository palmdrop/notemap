import { answered } from "#api/http";
import type { Item, ItemId, SuppliedArguments, Tag } from "#api/types";
import { namedIn, uploaded } from "#assets/assets";
import { unchanged, type Applied } from "#state/applied";
import { cached, revised, type ClientState } from "#state/cache";
import { placed } from "#state/pages";
import { replacing, type Handler, type Landed } from "../handler";
import type { Operation } from "../operations";

function tagging(
  item: ItemId,
  tags: readonly string[],
  supplied: Readonly<Record<string, SuppliedArguments>> = {},
): readonly Operation[] {
  return tags.map((tag) => {
    const values = supplied[tag];
    return values === undefined
      ? { kind: "tag", item, tag }
      : { kind: "tag", item, tag, arguments: values };
  });
}

type Words = Pick<Item, "payload" | "contentUpdatedAt">;

/**
 * By the words an edit drew, what they replaced, once the edit is taken back.
 * An edit drawn over another holds the other's words as what it replaced, and
 * those may since have been refused: they are followed back to words that were
 * not, so two refusals leave what the pool holds rather than what it refused.
 */
const takenBack = new WeakMap<Item["payload"], Words>();

function standing(words: Words): Words {
  let current = words;
  for (;;) {
    const before = takenBack.get(current.payload);
    if (before === undefined) return current;
    current = before;
  }
}

/**
 * Drawn as an amendment; another client may have routed it since, and the
 * settlement is what reconciles that.
 */
function amending(
  state: ClientState,
  operation: Extract<Operation, { kind: "edit" }>,
  at: string,
): Applied {
  const previous = state.items.get(operation.item);
  if (previous === undefined) return unchanged(state);

  const carried = previous.tags ?? [];
  const added: readonly Tag[] = (operation.tags ?? [])
    .filter((name) => !carried.some((held) => held.name === name))
    .map((name) => ({ name, by: { kind: "person" }, addedAt: at }));

  const amended: Item = {
    ...previous,
    payload: operation.envelope.payload,
    contentUpdatedAt: at,
    ...(added.length === 0 ? {} : { tags: [...carried, ...added] }),
  };

  return {
    state: placed({ ...state, items: cached(state, [amended]) }, [
      operation.item,
    ]),
    // Only what this wrote goes back: a settlement reverts long after the
    // apply, and a tag drawn since is not this guess's to discard.
    undo: (current) => {
      takenBack.set(amended.payload, {
        payload: previous.payload,
        ...(previous.contentUpdatedAt === undefined
          ? {}
          : { contentUpdatedAt: previous.contentUpdatedAt }),
      });
      const held = current.items.get(operation.item);
      if (held === undefined) return current;

      // Words drawn over these since are a later edit's, still to send.
      const ours = held.payload === amended.payload;
      const { contentUpdatedAt: drawn, ...rest } = held;
      const words: Words = ours
        ? standing({
            payload: previous.payload,
            ...(previous.contentUpdatedAt === undefined
              ? {}
              : { contentUpdatedAt: previous.contentUpdatedAt }),
          })
        : {
            payload: held.payload,
            ...(drawn === undefined ? {} : { contentUpdatedAt: drawn }),
          };
      const restored: Item = {
        ...rest,
        ...words,
        ...(added.length === 0
          ? {}
          : {
              tags: (held.tags ?? []).filter(
                (tag) => !added.some((one) => one.name === tag.name),
              ),
            }),
      };

      return placed({ ...current, items: cached(current, [restored]) }, [
        operation.item,
      ]);
    },
  };
}

export const edit: Handler<"edit"> = {
  targets: (operation) => [operation.item],
  classification: ({ item, tags }) =>
    (tags ?? []).map((tag) => ({ item, tag })),
  revises: (operation) => [operation.item],
  assets: ({ envelope }) => namedIn(envelope.payload),

  apply: amending,
  redraw: amending,

  async send(sending, operation): Promise<Landed> {
    // A revision is an ordinary capture, so its payload may name bytes the pool
    // has never seen — an edit of a picture captured while it was out of reach.
    await uploaded(sending, namedIn(operation.envelope.payload));

    const outcome = await answered(
      sending.api.POST("/v1/items/{id}/edit", {
        params: { path: { id: operation.item } },
        body: operation.envelope,
      }),
    );
    const tags = operation.tags ?? [];

    if (outcome.kind === "amended") {
      return {
        settle: replacing(outcome.item),
        next: tagging(outcome.item.id, tags, operation.arguments),
      };
    }

    // The guess goes back first, or the item keeps content it never carried.
    const revision = outcome.revision;
    return {
      settle: (state: ClientState, revert) =>
        revised(revert(state), operation.item, revision),
      next: tagging(revision.id, tags, operation.arguments),
    };
  },
};
