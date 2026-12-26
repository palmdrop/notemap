import type { Action, Agent, ItemId, Tag } from "#api/types";

import { reclassifies } from "#outbox/registry";
import { waiting } from "#outbox/undrained";
import { cached, type ClientState } from "./cache";
import { leaving, placed } from "./pages";

/**
 * The kinds that say an item is processed, which is the whole of what takes a
 * row off the queue.
 */
const PROCESSING: ReadonlySet<string> = new Set([
  "template-fired",
  "delivery-held",
  "routed",
  "delivery-reinstated",
  "archived",
  "revised",
  "purged",
]);

/** A tag's agent is never notemap, which tags nothing. */
function tagAgent(by: Agent): Tag["by"] | undefined {
  return by.kind === "notemap" ? undefined : by;
}

/** Whether this client has a change to this tag of this item still to send. */
function reclassifying(state: ClientState, id: string, tag: string): boolean {
  return waiting(state.outbox).some(({ operation }) =>
    reclassifies(operation, id, tag),
  );
}

/**
 * A tag an action added or took off, applied to the copy held of its item.
 * Not where this client has its own change to the same tag still unsent: the
 * copy already says what the person did last, and an older action would undo it.
 */
function reclassifiedBy(state: ClientState, action: Action): ClientState {
  const id = action.subject;
  const tag = action.detail["tag"];
  const item = id === undefined ? undefined : state.items.get(id);
  if (item === undefined || typeof tag !== "string") return state;
  if (reclassifying(state, item.id, tag)) return state;

  const held = item.tags ?? [];
  const has = held.some((each) => each.name === tag);

  let tags: readonly Tag[] | undefined;
  if (action.kind === "untagged" && has) {
    tags = held.filter((each) => each.name !== tag);
  } else if (action.kind === "tagged" && !has) {
    const by = tagAgent(action.by);
    if (by !== undefined)
      tags = [...held, { name: tag, by, addedAt: action.at }];
  }
  if (tags === undefined) return state;

  return placed(
    { ...state, items: cached(state, [{ ...item, tags: [...tags] }]) },
    [item.id],
  );
}

/**
 * What the pool did while nobody was asking it, applied to the surfaces. The
 * queue can be wrong about what is processed — an item processed elsewhere
 * leaves it with nothing here to notice, until a read says so — and a filtered
 * page about what carries its tags, which is why a tag added or taken off is
 * applied to the copy held as well.
 *
 * What arrived or returned is not placed here: an action carries no item to
 * place, so `heard` names what to read and the read places it. An item this
 * client is sending an operation about is left to that operation's answer.
 */
export function caughtUp(
  state: ClientState,
  actions: readonly Action[],
  sending: ReadonlySet<ItemId>,
): ClientState {
  let current = state;
  for (const action of actions) {
    if (action.kind === "tagged" || action.kind === "untagged") {
      current = reclassifiedBy(current, action);
    } else if (
      PROCESSING.has(action.kind) &&
      action.subject !== undefined &&
      !sending.has(action.subject)
    ) {
      current = leaving(current, [action.subject], "queue");
    }
  }
  return current;
}

/**
 * The kinds that change what a held item's routing summary says. An action
 * names no summary, and folding counts from one would count a record twice
 * where the answer that made it was folded already, so the item is read again
 * instead.
 */
const REROUTING: ReadonlySet<string> = new Set([
  "template-fired",
  "delivery-held",
  "routed",
  "delivery-reinstated",
  "mark-amended",
]);

/**
 * The kinds that may make an item work again, held or not, and change a held
 * one's routing as well. Whether it is work again is the read's to say: a
 * cancelled record may leave others standing.
 */
const RETURNING: ReadonlySet<string> = new Set([
  "unarchived",
  "delivery-cancelled",
  "delivery-withdrawn",
  "work-abandoned",
]);

/**
 * The kinds that may move when a held item was processed, beyond the ones above.
 * Several say nothing of the instant it took, so the item is read again; only
 * while a page is read by it, where a row's place depends on it.
 */
const REPROCESSING: ReadonlySet<string> = new Set([
  "archived",
  "revised",
  "delivery-failed",
]);

function readByProcessed(state: ClientState): boolean {
  return (
    state.feed.by === "processed" || state.filtered.feed?.by === "processed"
  );
}

export type Heard = {
  /** Every item to read, each once, which the reads place where they belong. */
  readonly read: readonly ItemId[];
  /** Of those, the captures and revisions this client neither holds nor is making. */
  readonly arrived: readonly ItemId[];
};

/** The item a revision made, which the action names in its detail. */
function revisionIn(action: Action): ItemId | undefined {
  const revision = action.detail["revision"];
  return typeof revision === "string" ? (revision as ItemId) : undefined;
}

/**
 * What these actions leave to read. A capture or a revision the client holds
 * is not news, being its own or one a read already drew; nor is a revision of
 * an item it has an edit of still to send, which is that edit landing. An item
 * that returned is read held or not, since it may belong inside a window that
 * never had it. An item with an operation still to send is left to that
 * operation's answer.
 */
export function heard(
  state: ClientState,
  actions: readonly Action[],
  unsent: ReadonlySet<ItemId>,
  revising: ReadonlySet<ItemId>,
): Heard {
  const read = new Set<ItemId>();
  const arrived = new Set<ItemId>();
  const byProcessed = readByProcessed(state);

  for (const action of actions) {
    const subject = action.subject;
    if (subject === undefined) continue;

    if (
      byProcessed &&
      REPROCESSING.has(action.kind) &&
      state.items.has(subject) &&
      !unsent.has(subject)
    ) {
      read.add(subject);
    }

    if (action.kind === "captured" || action.kind === "revised") {
      if (action.kind === "revised" && revising.has(subject)) continue;
      const id = action.kind === "revised" ? revisionIn(action) : subject;
      if (id === undefined || state.items.has(id) || unsent.has(id)) continue;
      read.add(id);
      arrived.add(id);
      continue;
    }

    if (unsent.has(subject)) continue;
    // Abandoned enrichment names the item too, and leaves its routing alone.
    if (action.kind === "work-abandoned" && !("record" in action.detail))
      continue;

    if (
      RETURNING.has(action.kind) ||
      (REROUTING.has(action.kind) && state.items.has(subject))
    ) {
      read.add(subject);
    }
  }

  return { read: [...read], arrived: [...arrived] };
}
