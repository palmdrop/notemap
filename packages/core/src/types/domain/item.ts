import type { TagAgent } from "./agent";
import type { Asset } from "./asset";
import type {
  DestinationId,
  ItemId,
  RoutingTemplateId,
  SourceId,
  TagName,
  Timestamp,
} from "./ids";
import type { Payload } from "./payload";

export type Tag = {
  readonly name: TagName;
  readonly by: TagAgent;
  readonly addedAt: Timestamp;
};

export type ArchiveState = {
  readonly archivedAt: Timestamp;
  readonly reason?: string;
};

export type RoutedTo =
  | { readonly kind: "destination"; readonly destination: DestinationId }
  /** A Manual mark, and the destination it names where it names one. */
  | { readonly kind: "user"; readonly destination?: DestinationId };

/** As much of an item's routing as a surface reading a page of them can carry. */
export type RoutingSummary = {
  readonly records: number;
  readonly pending: number;
  /** Distinct, in the order the records were made. */
  readonly to: readonly RoutedTo[];
  /**
   * The templates whose records stand, distinct and in the same order. What
   * says a trigger tag cannot come off without asking for the records.
   */
  readonly templates: readonly RoutingTemplateId[];
};

/** One tag, and how much of the pool carries it. Every item carrying it is counted. */
export type TagUse = {
  readonly name: TagName;
  readonly items: number;
  /** Of those, the ones the queue holds. */
  readonly unprocessed: number;
};

/** How much the pool holds, counted rather than paged. */
export type Counts = {
  /** Every item the queue holds. */
  readonly queue: number;
  /** Every item captured at or after the time asked about, where one was. */
  readonly captured?: number;
};

/** What core submits to be written. Excludes every field the store owns or derives. */
export type ItemRecord = {
  readonly id: ItemId;
  readonly source: SourceId;
  readonly sourceItemId: string;
  readonly payload: Payload;
  readonly tags: readonly Tag[];
  readonly createdAt: Timestamp;
  /** Minutes east of UTC at the moment of capture, where the capture knew it. */
  readonly utcOffset?: number;
  readonly contentUpdatedAt?: Timestamp;
  readonly revisionOf?: ItemId;
  /** The head of the line this capture was made to continue, where the source had diverged from it. */
  readonly continues?: ItemId;
  /** What the line's source last said, where the item now says something else. */
  readonly sourceWord?: Payload;
  readonly archived?: ArchiveState;
};

/** A record plus what the store derives from the rest of the pool around it. */
export type Item = ItemRecord & {
  readonly modifiedAt: Timestamp;
  /**
   * The latest processing decision: each routing record's, the archiving while
   * archived, each revision's capture. The capture itself where there is none.
   * Derived, so undoing a decision moves it back.
   */
  readonly processedAt: Timestamp;
  readonly revisedInto: readonly ItemId[];
  readonly routing?: RoutingSummary;
  /**
   * Every asset the payload references, resolved, in slot order. Absent where
   * it references none.
   */
  readonly assets?: readonly Asset[];
};

export type EditOutcome =
  | { readonly kind: "amended"; readonly item: Item }
  | {
      readonly kind: "revised";
      readonly revision: Item;
      readonly revisionOf: ItemId;
    };
