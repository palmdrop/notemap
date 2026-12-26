import type {
  DestinationId,
  FeedFilter,
  ItemState,
  SourceId,
  TagName,
} from "@notemap/core";
import { placeholders, type Bindable } from "@notemap/sqlite";

import { STANDS } from "../routing/sql";
import { STATE_CLAUSES } from "./clauses";

type Clauses = {
  readonly sql: readonly string[];
  readonly params: Bindable[];
};

/** One `EXISTS` per tag, so an item is read only where it carries every one. */
function carrying(tags: readonly TagName[]): Clauses {
  return {
    sql: tags.map(
      () =>
        `EXISTS (SELECT 1 FROM item_tags AS carried
                 WHERE carried.item_id = item.id AND carried.name = ?)`,
    ),
    params: [...tags],
  };
}

function inStates(states: readonly ItemState[]): Clauses {
  if (states.length === 0) return { sql: [], params: [] };
  const any = [...new Set(states)].map((state) => STATE_CLAUSES[state]);
  return { sql: [`(${any.join(" OR ")})`], params: [] };
}

function routedTo(destinations: readonly DestinationId[]): Clauses {
  if (destinations.length === 0) return { sql: [], params: [] };
  return {
    sql: [
      `EXISTS (SELECT 1 FROM routing_records AS sent
               WHERE sent.item_id = item.id
                 AND sent.${STANDS}
                 AND (sent.destination IN (${placeholders(destinations.length)})
                      OR sent.place_destination IN (${placeholders(destinations.length)})))`,
    ],
    params: [...destinations, ...destinations],
  };
}

/** One `instr` per term, against words folded as the terms were. */
function holding(terms: readonly string[]): Clauses {
  return {
    sql: terms.map(() => `instr(item.words, ?) > 0`),
    params: [...terms],
  };
}

function capturedThrough(sources: readonly SourceId[]): Clauses {
  if (sources.length === 0) return { sql: [], params: [] };
  return {
    sql: [`item.source_id IN (${placeholders(sources.length)})`],
    params: [...sources],
  };
}

export function filtered(filter: FeedFilter = {}): Clauses {
  const parts = [
    carrying(filter.tags ?? []),
    holding(filter.words ?? []),
    inStates(filter.states ?? []),
    routedTo(filter.destinations ?? []),
    capturedThrough(filter.sources ?? []),
  ];
  return {
    sql: parts.flatMap((part) => part.sql),
    params: parts.flatMap((part) => part.params),
  };
}
