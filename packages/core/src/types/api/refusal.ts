import type { ItemId, LeaseId, Timestamp } from "../domain/ids";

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

export type RebuildRefusal =
  | { readonly kind: "pool-not-empty" }
  | { readonly kind: "mirror-unreadable"; readonly detail: string };
