import type { Api } from "#api/http";
import type { AssetId, Item, ItemId } from "#api/types";
import type { Applied, Undo } from "#state/applied";
import { settle, type ClientState } from "#state/cache";
import type { Operation, OperationKind } from "./operations";

type Of<K extends OperationKind> = Extract<Operation, { kind: K }>;

/** What a send reaches: the pool, and the bytes no JSON body can carry. */
export type Sending = {
  readonly api: Api;
  readonly bytes: (asset: AssetId) => Promise<File | undefined>;
};

/** `revert` is for an outcome that took a different shape from the one drawn. */
export type Settlement = (state: ClientState, revert: Undo) => ClientState;

/** A settlement, and what may be sent only once this operation has landed. */
export type Landed = {
  readonly settle: Settlement;
  readonly next: readonly Operation[];
};

export function replacing(item: Item): Settlement {
  return (state) => settle(state, [item]);
}

/** A tag an operation adds or takes off, and the item it draws that on. */
export type Reclassification = {
  readonly item: ItemId;
  readonly tag: string;
};

/** Everything one operation knows about itself. */
export type Handler<K extends OperationKind> = {
  /** Which items it is about, and therefore what it drains in order with. */
  readonly targets: (operation: Of<K>) => readonly ItemId[];
  /** The kind that undoes this one, resolved last-write-wins by operation-time. */
  readonly opposedBy?: OperationKind;
  /**
   * Whether two opposing operations concern the same thing and not merely the
   * same item — two tags of one item oppose only if they name one tag.
   */
  readonly conflicts?: (one: Of<K>, other: Operation) => boolean;
  readonly classification: (operation: Of<K>) => readonly Reclassification[];
  /** The items it may make a revision of. */
  readonly revises: (operation: Of<K>) => readonly ItemId[];
  /** The assets its payload names, whose bytes go up before it. */
  readonly assets: (operation: Of<K>) => readonly AssetId[];
  readonly apply: (state: ClientState, operation: Of<K>, at: string) => Applied;
  /**
   * Drawn again over an answer about `items` alone. `drawn` is what was drawn
   * before, whose undo for the rest still stands. A kind whose `apply` reaches
   * no further than `items` gives `apply`; `false` is not drawn again.
   */
  readonly redraw:
    | ((
        state: ClientState,
        operation: Of<K>,
        at: string,
        items: readonly ItemId[],
        drawn?: Applied,
      ) => Applied)
    | false;
  readonly send: (
    sending: Sending,
    operation: Of<K>,
  ) => Promise<Settlement | Landed>;
};
