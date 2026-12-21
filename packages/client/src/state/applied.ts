import type { ItemId } from "#api/types";
import type { ClientState } from "./cache";

export type Undo = (state: ClientState) => ClientState;

/**
 * A cache change and the reversal for a refusal to run. The reversal takes the
 * state as it is by then, not as it was, because other operations may have
 * settled in between.
 */
export type Applied = {
  readonly state: ClientState;
  readonly undo: Undo;
  /** By item, for an operation about several: what takes back each one's own drawing. */
  readonly parts?: ReadonlyMap<ItemId, Undo>;
};

export function unchanged(state: ClientState): Applied {
  return { state, undo: (current) => current };
}
