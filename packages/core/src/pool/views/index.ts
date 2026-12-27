import { ranking } from "../ranking";
import type { PoolPorts } from "#types/api/ports";
import type { Action, ActionQuery } from "#types/domain/action-log";
import type { FeedFilter, SurfaceFilter } from "#types/domain/filter";
import type { Timestamp } from "#types/domain/ids";
import type { Counts, Item, TagUse } from "#types/domain/item";
import type { SourceUse } from "#types/domain/source";
import type {
  FeedPageRequest,
  OrderedPage,
  PageRequest,
  PickKey,
  ReadOrder,
  Slice,
} from "#types/result";

export type { TagFilterRefusal, WordsFilterRefusal } from "./filter";

export interface ViewsApi {
  feed(page: FeedPageRequest, filter?: FeedFilter): Promise<Slice<Item>>;
  /** Oldest first unless asked otherwise, which is the only way it differs from the feed. */
  queue(page: PageRequest, filter?: SurfaceFilter): Promise<Slice<Item>>;
  archived(page: PageRequest, filter?: SurfaceFilter): Promise<Slice<Item>>;
  /** `since` adds how many were captured from then on: a shell asks from its own midnight. */
  counts(since?: Timestamp): Promise<Counts>;
}

export interface TagsApi {
  /**
   * Whole and unpaginated: a caller completing a tag holds the set and matches
   * it itself. By frecency unless asked by name.
   */
  inUse(by?: PickKey): Promise<readonly TagUse[]>;
}

export interface SourcesApi {
  /**
   * Every source the pool has seen, most recently captured first. Whole and
   * unnarrowed, as tags are: a source is discovered rather than created, so
   * there is nothing to list beside what the items say.
   */
  inUse(): Promise<readonly SourceUse[]>;
}

export interface ActionsApi {
  read(query: ActionQuery, page: PageRequest): Promise<Slice<Action>>;
}

function ordered<P>(page: PageRequest<P>, fallback: ReadOrder): OrderedPage<P> {
  return { ...page, order: page.order ?? fallback };
}

export function viewsApi(ports: PoolPorts): ViewsApi {
  const { store } = ports;
  return {
    feed: (page, filter) =>
      store.feed(
        { ...ordered(page, "newest-first"), by: page.by ?? "capture" },
        filter,
      ),
    queue: (page, filter) => store.queue(ordered(page, "oldest-first"), filter),
    archived: (page, filter) =>
      store.archived(ordered(page, "oldest-first"), filter),
    counts: (since) => store.counts(since),
  };
}

export function tagsApi(ports: PoolPorts): TagsApi {
  return { inUse: (by) => ports.store.tagsInUse(ranking(ports, by)) };
}

export function sourcesApi(ports: PoolPorts): SourcesApi {
  return { inUse: () => ports.store.sourcesInUse() };
}

export function actionsApi(ports: PoolPorts): ActionsApi {
  return {
    read: (query, page) =>
      ports.store.actions(query, ordered(page, "newest-first")),
  };
}
