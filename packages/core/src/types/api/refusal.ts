import type { PoolSettingType } from "../domain/pool-setting";
import type { JobKind } from "../domain/work";
import type {
  ItemId,
  LeaseId,
  PoolSettingName,
  Timestamp,
} from "../domain/ids";

export type SubjectRefusal =
  | { readonly kind: "no-such-item"; readonly item: ItemId }
  | {
      readonly kind: "item-purged";
      readonly item: ItemId;
      readonly at: Timestamp;
    };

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
