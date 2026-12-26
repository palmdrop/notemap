import type { Item, ItemId, RoutingRecord, RoutingSummary } from "#api/types";

import { cached, type ClientState } from "./cache";
import { leaving, placed, resorted } from "./pages";

type RoutedTo = RoutingSummary["to"][number];

function wentTo(record: RoutingRecord): RoutedTo {
  const target = record.target;
  if (target.kind === "destination") {
    return { kind: "destination", destination: target.destination };
  }
  const place = target.place;
  return place !== undefined && "destination" in place
    ? { kind: "user", destination: place.destination }
    : { kind: "user" };
}

/** Distinct, in the order the records were made, as the pool answers it. */
function targets(
  held: readonly RoutedTo[],
  arriving: readonly RoutedTo[],
): RoutedTo[] {
  const merged = [...held];
  for (const went of arriving) {
    const already = merged.some((each) =>
      went.kind === "destination"
        ? each.kind === "destination" && each.destination === went.destination
        : each.kind === "user" && each.destination === went.destination,
    );
    if (!already) merged.push(went);
  }
  return merged;
}

/** Distinct, in the order the records were made. */
function applied(
  held: readonly string[],
  arriving: readonly RoutingRecord[],
): string[] {
  const merged = [...held];
  for (const record of arriving) {
    const template = record.applied?.template;
    if (template !== undefined && !merged.includes(template)) {
      merged.push(template);
    }
  }
  return merged;
}

/** What the pool would answer for these records, so a re-read changes nothing. */
export function summarise(
  records: readonly RoutingRecord[],
): RoutingSummary | undefined {
  const standing = records.filter((record) => record.withdrawnAt === undefined);
  if (standing.length === 0) return undefined;

  return {
    records: standing.length,
    pending: standing.filter((record) => record.state === "pending").length,
    to: targets([], standing.map(wentTo)),
    templates: applied([], standing),
  };
}

function withRouting(
  state: ClientState,
  id: ItemId,
  routing: RoutingSummary | undefined,
): ReadonlyMap<ItemId, Item> {
  const item = state.items.get(id);
  if (item === undefined) return state.items;

  const { routing: _held, ...rest } = item;
  return cached(state, [
    { ...rest, ...(routing === undefined ? {} : { routing }) },
  ]);
}

/**
 * The pool has recorded a routing decision, so the item is out of the queue —
 * core derives processed as holding no routing record. Folded into the held
 * copy rather than read back: a record that answered pending and landed later
 * still reads as pending until the item is read again.
 */
export function processed(
  state: ClientState,
  id: ItemId,
  record: RoutingRecord,
): ClientState {
  const held = state.items.get(id)?.routing;
  const routed = withRouting(state, id, {
    records: (held?.records ?? 0) + 1,
    pending: (held?.pending ?? 0) + (record.state === "pending" ? 1 : 0),
    to: targets(held?.to ?? [], [wentTo(record)]),
    templates: applied(held?.templates ?? [], [record]),
  });
  const item = routed.get(id);
  // The record's decision time is the key itself, so this is no guess.
  const items =
    item === undefined
      ? routed
      : cached({ ...state, items: routed }, [processedLater(item, record.at)]);

  return resorted(leaving({ ...state, items }, [id], "queue"), id);
}

/** An item processed at `at`, which moves its key on and never back. */
export function processedLater(item: Item, at: string): Item {
  return at > item.processedAt ? { ...item, processedAt: at } : item;
}

/**
 * A cancelled decision leaves the pool's remaining records, and an item holding
 * none that stands is work again — back at the content time it left with
 * rather than at the newest end, which is core's third kind of queue event.
 */
export function holding(
  state: ClientState,
  id: ItemId,
  records: readonly RoutingRecord[],
): ClientState {
  const summary = summarise(records);
  const held = { ...state, items: withRouting(state, id, summary) };
  if (summary !== undefined) return held;

  return placed(held, [id]);
}
