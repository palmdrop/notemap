import type { SchemaIssue } from "../json";
import type { PoolSettingType } from "../domain/pool-setting";
import type { JobKind } from "../domain/work";
import type {
  BlobHash,
  CapabilityName,
  DestinationId,
  ItemId,
  LeaseId,
  PayloadTypeName,
  PoolSettingName,
  RoutingRecordId,
  Timestamp,
} from "../domain/ids";

export type SubjectRefusal =
  | { readonly kind: "no-such-item"; readonly item: ItemId }
  | {
      readonly kind: "item-purged";
      readonly item: ItemId;
      readonly at: Timestamp;
    };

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
