import type { SchemaIssue } from "../json";
import type { PoolSettingType } from "../domain/pool-setting";
import type { JobKind } from "../domain/work";
import type {
  AssetId,
  BlobHash,
  CapabilityName,
  DestinationId,
  DestinationKindName,
  ItemId,
  LeaseId,
  PayloadTypeName,
  PoolSettingName,
  RoutingRecordId,
  RoutingTemplateId,
  TagName,
  Timestamp,
} from "../domain/ids";

export type SubjectRefusal =
  | { readonly kind: "no-such-item"; readonly item: ItemId }
  | {
      readonly kind: "item-purged";
      readonly item: ItemId;
      readonly at: Timestamp;
    };

export type CaptureRefusal =
  | { readonly kind: "unknown-payload-type"; readonly type: PayloadTypeName }
  | {
      readonly kind: "payload-invalid";
      readonly issues: readonly SchemaIssue[];
    }
  | { readonly kind: "unknown-asset"; readonly asset: AssetId }
  | { readonly kind: "capture-id-conflict"; readonly existing: ItemId }
  | { readonly kind: "source-item-changed"; readonly existing: ItemId }
  /** Upstream and somebody else have both changed the head, which a continuation answers. */
  | { readonly kind: "source-item-diverged"; readonly existing: ItemId }
  /** What it names is not the head, edited by somebody else, of a line from this source. */
  | { readonly kind: "continues-not-head"; readonly continues: ItemId };

/**
 * Everything a capture's payload is refused for, less `unknown-payload-type`: the
 * type an edit carries is the item's own, and one that differs is a change.
 */
export type EditRefusal =
  | SubjectRefusal
  | {
      readonly kind: "payload-invalid";
      readonly issues: readonly SchemaIssue[];
    }
  | { readonly kind: "payload-type-changed"; readonly from: PayloadTypeName }
  | { readonly kind: "unknown-asset"; readonly asset: AssetId }
  /** The envelope's identity already names an item that is not a revision of this one. */
  | { readonly kind: "source-item-changed"; readonly existing: ItemId }
  /** The item has been revised or continued since, and only the head of a line is revised. */
  | { readonly kind: "not-head"; readonly head: ItemId };

/** A filter naming a tag that trims to nothing, which no item could carry. */
export type TagFilterRefusal = {
  readonly kind: "tag-invalid";
  readonly tag: string;
};

/** Words past what a search can sensibly be, which is a paste rather than a question. */
export type WordsFilterRefusal = {
  readonly kind: "words-too-long";
  readonly limit: number;
};

export type TagRefusal =
  | SubjectRefusal
  | { readonly kind: "tag-invalid"; readonly tag: string }
  /**
   * The tag is a trigger tag and its template could not route: nothing is
   * written and the tag does not land. A tag that filed nothing would be spent
   * — re-applying it is a no-op — and the person is the only one who can go and
   * fix what the template says. A destination that merely could not be reached
   * is not this: that is the delivery's business, and the reservation waits.
   */
  | {
      readonly kind: "trigger-refused";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
      readonly detail: string;
    }
  /**
   * The tag filed this item and what it filed still stands, so it is not the
   * person's to take off: putting it back would file a second copy rather than
   * undo the first. Cancelling the record is the way back, and it gives the tag
   * with it. Only `/untag` can raise this.
   */
  | {
      readonly kind: "trigger-tag-held";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
      readonly record: RoutingRecordId;
    };

export type TaggingRefusal = Exclude<
  TagRefusal,
  { readonly kind: "trigger-tag-held" }
>;

export type UntaggingRefusal = Exclude<
  TagRefusal,
  { readonly kind: "trigger-refused" }
>;

export type ArchiveRefusal =
  | SubjectRefusal
  | {
      readonly kind: "already-archived";
      readonly item: ItemId;
      readonly at: Timestamp;
    }
  | { readonly kind: "not-archived"; readonly item: ItemId };

/** Every way a destination can be refused before anything is attempted. */
export type DestinationRefusal =
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "unknown-destination-kind";
      readonly destinationKind: DestinationKindName;
    }
  | {
      readonly kind: "invalid-destination-settings";
      readonly issues: readonly SchemaIssue[];
    };

export type DestinationCreationRefusal = Exclude<
  DestinationRefusal,
  { readonly kind: "unknown-destination" }
>;

/** Retirement carries the instant it happened, which a second one would overwrite. */
export type RetireRefusal =
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "already-retired";
      readonly destination: DestinationId;
      readonly at: Timestamp;
    }
  | { readonly kind: "not-retired"; readonly destination: DestinationId };

/**
 * Retiring is what removal means for a destination a record has ever named, so
 * the refusal names the destination the caller should retire instead.
 */
export type DestinationDeletionRefusal =
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "destination-in-use";
      readonly destination: DestinationId;
    };

/**
 * Everything a template can be refused for before anything is attempted. The
 * arguments are not among them: a pattern is checked when it is written
 * (statically total, so it expands for every item), and whether the capability
 * still accepts them is a live question the report answers.
 */
export type RoutingTemplateRefusal =
  | {
      readonly kind: "unknown-template";
      readonly template: RoutingTemplateId;
    }
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  /** Not a tag at all — empty, or nothing but space. */
  | { readonly kind: "trigger-tag-invalid"; readonly tag: string }
  /** A tag, but outside the reserved namespace a trigger tag must live in. */
  | { readonly kind: "trigger-tag-unreserved"; readonly tag: string }
  | {
      readonly kind: "trigger-tag-taken";
      readonly tag: TagName;
      readonly template: RoutingTemplateId;
    }
  /** A pattern naming something no item has. Refused when it is written. */
  | {
      readonly kind: "unknown-pattern-field";
      readonly pattern: string;
      readonly field: string;
    }
  | {
      readonly kind: "unknown-pattern-format";
      readonly pattern: string;
      readonly format: string;
    }
  /** A field that cannot be asked: unnamed, or the folder mode, which is core's. */
  | { readonly kind: "asked-invalid"; readonly field: string };

export type TemplateCreationRefusal = Exclude<
  RoutingTemplateRefusal,
  { readonly kind: "unknown-template" }
>;

export type TemplateDeletionRefusal = Extract<
  RoutingTemplateRefusal,
  { readonly kind: "unknown-template" }
>;

/**
 * What a template is refused for when it is applied with arguments of its own.
 * Whether the values fit the capability is the schema's to say, as it is for any
 * route.
 */
export type SuppliedArgumentsRefusal =
  /** A value for a field the template fixes, which applying it cannot change. */
  | { readonly kind: "argument-not-asked"; readonly field: string }
  /** An asked field with no value given and no default to fall back on. */
  | { readonly kind: "argument-missing"; readonly field: string };

export type PreparationRefusal =
  | SubjectRefusal
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "capability-undeclared";
      readonly capability: CapabilityName;
    }
  | {
      readonly kind: "payload-type-unsupported";
      readonly type: PayloadTypeName;
      readonly accepts: readonly PayloadTypeName[];
    }
  | {
      readonly kind: "arguments-invalid";
      readonly issues: readonly SchemaIssue[];
    }
  /** The words this delivery was asked to carry, against the item's own payload type. */
  | {
      readonly kind: "content-invalid";
      readonly issues: readonly SchemaIssue[];
    }
  /**
   * Only ever a rewrite: nothing else here reads the payload type's schema, and
   * an item holding a type the running config has no descriptor for is a pool
   * that changed under itself rather than a request that was wrong.
   */
  | { readonly kind: "unknown-payload-type"; readonly type: PayloadTypeName }
  | {
      readonly kind: "destination-retired";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "destination-unusable";
      readonly destination: DestinationId;
      readonly detail: string;
    };

/** Asking the destination to describe itself is the one check that can fail to reach it. */
export type DescribeFailure = {
  readonly kind: "unreachable";
  readonly detail: string;
};

/** Whoever holds a lease may be halfway through the attempt, and its outcome is not the canceller's to decide. */
export type CancelRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-pending"; readonly record: RoutingRecordId }
  | { readonly kind: "delivery-in-flight"; readonly record: RoutingRecordId };

/** A pending delivery is cancelled and a mark by hand is cancelled: neither is withdrawn. */
export type WithdrawRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-delivered"; readonly record: RoutingRecordId }
  | { readonly kind: "marked-by-hand"; readonly record: RoutingRecordId }
  | { readonly kind: "already-withdrawn"; readonly record: RoutingRecordId };

/**
 * An item edited since the withdrawal no longer holds the words the record
 * says went, so the record cannot stand for it again. Nor can it beside a
 * decision its template has made since.
 */
export type ReinstateRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-withdrawn"; readonly record: RoutingRecordId }
  | {
      readonly kind: "edited-since-withdrawal";
      readonly record: RoutingRecordId;
    }
  | {
      readonly kind: "superseded";
      readonly record: RoutingRecordId;
      readonly by: RoutingRecordId;
    };

/** Only a record that went somewhere can be looked for. */
export type LocateRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-delivered"; readonly record: RoutingRecordId }
  | { readonly kind: "marked-by-hand"; readonly record: RoutingRecordId };

export type DeliveryRefusal = PreparationRefusal | DescribeFailure;

/** What resolving a template refuses: never a value missing, since it answers as far as it was given. */
export type TemplateResolveRefusal =
  | { readonly kind: "no-such-item"; readonly item: ItemId }
  | { readonly kind: "unknown-template"; readonly template: RoutingTemplateId }
  | Extract<SuppliedArgumentsRefusal, { readonly kind: "argument-not-asked" }>;

export type TemplateAsIsRefusal = Exclude<
  TemplateResolveRefusal,
  { readonly kind: "argument-not-asked" }
>;

/**
 * Routing from a template is routing, plus what only a template can be refused
 * for. Nothing about the patterns is here: what saved expands.
 */
export type TemplateRoutingRefusal =
  | DeliveryRefusal
  | SuppliedArgumentsRefusal
  | { readonly kind: "unknown-template"; readonly template: RoutingTemplateId };

/**
 * A preview is refused for the reasons a route is refused, minus the ones about
 * an attempt: nothing is attempted. Being unable to reach the destination is
 * reported rather than refused, since it stops the seeing and not the deciding.
 */
export type PreviewRefusal = PreparationRefusal;

/** A destination a Manual mark names is one a person could still pick. */
export type NamedDestinationRefusal =
  | {
      readonly kind: "unknown-destination";
      readonly destination: DestinationId;
    }
  | {
      readonly kind: "destination-retired";
      readonly destination: DestinationId;
    };

export type RoutingRefusal =
  | SubjectRefusal
  | NamedDestinationRefusal
  /** A second Manual mark says nothing the first does not: `amendMark` says it again. */
  | { readonly kind: "already-marked"; readonly item: ItemId };

/** Only a Manual mark is amended: a delivery is withdrawn instead. */
export type AmendMarkRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "not-a-mark"; readonly record: RoutingRecordId }
  | NamedDestinationRefusal;

/** A record with no output is ordinary, and not an error condition anywhere else. */
export type OutputRefusal =
  | { readonly kind: "no-such-record"; readonly record: RoutingRecordId }
  | { readonly kind: "no-output"; readonly record: RoutingRecordId }
  | { readonly kind: "blob-missing"; readonly blob: BlobHash };

export type AssetRefusal =
  | { readonly kind: "no-such-asset"; readonly asset: AssetId }
  | { readonly kind: "blob-missing"; readonly blob: BlobHash };

export type AssetStoreRefusal =
  /**
   * The id is the uploader's, so two uploads can claim one. Refused only where
   * they disagree: identical bytes under the same name and media type are the
   * same asset arriving twice.
   */
  | { readonly kind: "asset-id-conflict"; readonly asset: AssetId }
  /** Not a no: the bytes were reused, a reclaim took them, and sending them again stores them. */
  | { readonly kind: "blob-reclaimed"; readonly blob: BlobHash };

export type LeaseRefusal = {
  readonly kind: "lease-lost";
  readonly lease: LeaseId;
};

/**
 * `wrong-outcome` is a caller reporting something the job cannot have produced:
 * a delivery's outcome for a mirror write. Refused rather than
 * ignored, because the outcome that was dropped is the one the work was for.
 */
export type CompletionRefusal =
  | LeaseRefusal
  | {
      readonly kind: "wrong-outcome";
      readonly lease: LeaseId;
      readonly work: JobKind;
    };

/** Facts and no sentence, on the table `http-v1.md` already states. */
export type PoolSettingRefusal =
  | {
      readonly kind: "unknown-pool-setting";
      readonly setting: PoolSettingName;
      readonly allowed: readonly PoolSettingName[];
    }
  | {
      readonly kind: "pool-setting-invalid";
      readonly setting: PoolSettingName;
      readonly expected: PoolSettingType;
    };

export type RebuildRefusal =
  | { readonly kind: "pool-not-empty" }
  | { readonly kind: "mirror-unreadable"; readonly detail: string };
