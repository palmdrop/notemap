import type { RoutingRecord } from "@notemap/client";

import { width } from "../frame/breakpoint";

/** What the sheet is open to do: route, or say where an item went by hand. */
export type QuickMode =
  | { readonly kind: "route" }
  /** Amending where the record is given, marking a new one where not. */
  | {
      readonly kind: "manual";
      readonly record?: RoutingRecord;
      /** Once it is marked, for a surface that moves on. */
      readonly onmarked?: () => void;
    };

let open = $state<string | undefined>(undefined);
let mode = $state<QuickMode>({ kind: "route" });

/**
 * The quick route, open for one item: the sheet a row's Route, a swipe, the
 * item's Route and `r` all open, drawn once by the frame. Manual opens it in
 * its Manual mode.
 */
export const quick = {
  /** The item it is open for. */
  get item(): string | undefined {
    return open;
  },
  get mode(): QuickMode {
    return mode;
  },
  open(item: string, as: QuickMode = { kind: "route" }): void {
    open = item;
    mode = as;
  },
  /** Manual, for one item: the sheet asks where it went. */
  manual(item: string, onmarked?: () => void): void {
    quick.open(item, {
      kind: "manual",
      ...(onmarked === undefined ? {} : { onmarked }),
    });
  },
  /**
   * Manual where a surface draws its fields in place: there when wide, by
   * `here`, and the sheet on a phone.
   */
  manualIn(item: string, here: () => void, onmarked?: () => void): void {
    if (width.wide) here();
    else quick.manual(item, onmarked);
  },
  close(): void {
    open = undefined;
    mode = { kind: "route" };
  },
};
