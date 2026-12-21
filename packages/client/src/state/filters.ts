import type { DestinationId, Item } from "#api/types";
import { fold, holds, stringsIn, termsOf } from "@notemap/text";

import type { ListPage } from "./pages";

export type Surface = "feed" | "queue";

/** What became of an item, as the feed is filtered by it. */
export type FilterState = "unprocessed" | "routed" | "archived" | "revised";

export const FILTER_STATES: readonly FilterState[] = [
  "unprocessed",
  "routed",
  "archived",
  "revised",
];

/**
 * What a page is read through: every tag and every term of the words, and any
 * one of each of the rest. Every list empty is the whole surface. States and
 * destinations are the feed's alone.
 */
export type Filter = {
  readonly tags: readonly string[];
  /** Folded as the pool folds them, so the cache and the pool keep the same items. */
  readonly words: readonly string[];
  readonly states: readonly FilterState[];
  readonly destinations: readonly DestinationId[];
  readonly sources: readonly string[];
};

/** A filter as an address or a caller names it, before it is tidied. */
export type FilterNamed = {
  readonly [kind in keyof Filter]?: readonly string[];
};

export const WHOLE: Filter = {
  tags: [],
  words: [],
  states: [],
  destinations: [],
  sources: [],
};

/** Blanks dropped, one of each, in the order named. */
function tidied(values: readonly string[]): string[] {
  const kept: string[] = [];
  for (const value of values) {
    if (value !== "" && !kept.includes(value)) kept.push(value);
  }
  return kept;
}

/**
 * Tags trimmed as the pool trims them; ids matched exactly, so not trimmed; a
 * state that is not one dropped, as a blank tag is.
 */
export function filterOf(named: FilterNamed = {}): Filter {
  return {
    tags: tidied((named.tags ?? []).map((tag) => tag.trim())),
    words: termsOf((named.words ?? []).join(" ")),
    states: tidied(named.states ?? []).filter((state): state is FilterState =>
      FILTER_STATES.includes(state as FilterState),
    ),
    destinations: tidied(named.destinations ?? []) as DestinationId[],
    sources: tidied(named.sources ?? []),
  };
}

/** The filter a surface may be read through: the queue takes tags and sources alone. */
export function filterFor(surface: Surface, filter: Filter): Filter {
  return surface === "feed"
    ? filter
    : { ...filter, states: [], destinations: [] };
}

export function isWhole(filter: Filter = WHOLE): boolean {
  return filterSize(filter) === 0 && filter.words.length === 0;
}

/**
 * How many things a filter names, counted across its kinds. The words are not
 * among them: they are typed rather than chosen, and say themselves.
 */
export function filterSize(filter: Filter = WHOLE): number {
  return (
    filter.tags.length +
    filter.states.length +
    filter.destinations.length +
    filter.sources.length
  );
}

function sameList(one: readonly string[], other: readonly string[]): boolean {
  return (
    one.length === other.length && one.every((value, at) => value === other[at])
  );
}

export function sameFilter(
  one: Filter = WHOLE,
  other: Filter = WHOLE,
): boolean {
  return (
    sameList(one.tags, other.tags) &&
    sameList(one.words, other.words) &&
    sameList(one.states, other.states) &&
    sameList(one.destinations, other.destinations) &&
    sameList(one.sources, other.sources)
  );
}

/**
 * Whether an item is the queue's, which is the same question as whether it is
 * a person's to edit. Named once because the shell, the settlement and the
 * cache all ask it, and a second copy of it would drift.
 */
export function unprocessed(item: Item): boolean {
  return (
    item.archived === undefined &&
    item.routing === undefined &&
    item.revisedInto.length === 0
  );
}

function stateOf(item: Item, state: FilterState): boolean {
  switch (state) {
    case "unprocessed":
      return unprocessed(item);
    case "routed":
      return item.routing !== undefined;
    case "archived":
      return item.archived !== undefined;
    case "revised":
      return item.revisedInto.length > 0;
  }
}

function routedTo(item: Item, destination: DestinationId): boolean {
  return (item.routing?.to ?? []).some(
    (to) => to.kind === "destination" && to.destination === destination,
  );
}

/** Any one of `named`, or no condition at all where it names nothing. */
function anyOf<T>(named: readonly T[], holds: (each: T) => boolean): boolean {
  return named.length === 0 || named.some(holds);
}

/** Keyed by the copy, which the cache replaces rather than changes. */
const folded = new WeakMap<Item, string>();

/** What the pool reads an item's words as: its text and its attachments' names, folded. */
function wordsOf(item: Item): string {
  const held = folded.get(item);
  if (held !== undefined) return held;
  const names = (item.assets ?? []).map((asset) => asset.filename);
  const words = fold([...stringsIn(item.payload.content), ...names].join("\n"));
  folded.set(item, words);
  return words;
}

function saying(item: Item, terms: readonly string[]): boolean {
  return terms.length === 0 || holds(wordsOf(item), terms);
}

function meets(item: Item, filter: Filter = WHOLE): boolean {
  const tags = item.tags ?? [];
  return (
    filter.tags.every((name) => tags.some((held) => held.name === name)) &&
    saying(item, filter.words) &&
    anyOf(filter.states, (state) => stateOf(item, state)) &&
    anyOf(filter.destinations, (destination) => routedTo(item, destination)) &&
    anyOf(filter.sources, (source) => item.source === source)
  );
}

/**
 * Whether an item is a page's to hold: the surface's own condition, and the
 * filter the page is read through. The one rule every page is kept by.
 */
export function belongs(surface: Surface, page: ListPage, item: Item): boolean {
  return (surface === "feed" || unprocessed(item)) && meets(item, page.filter);
}
