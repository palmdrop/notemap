import type { Api } from "#api/http";
import type { Action, ItemId } from "#api/types";
import { revising, undrained } from "#outbox/undrained";
import type { ClientState } from "#state/cache";
import { caughtUp, heard } from "#state/catching-up";
import type { Writable } from "../observable/observable";
import { readAfterReturn } from "../surfaces/reads";

export type AppliedDeps = {
  readonly api: Api;
  readonly state: Writable<ClientState>;
  /** The items this process is sending an operation about. */
  readonly sendingHere: () => ReadonlySet<ItemId>;
  readonly rereadAll: (ids: readonly ItemId[]) => Promise<void>;
  /** What the pool counts may have moved. */
  readonly stale: () => void;
  readonly report: (error: unknown) => void;
};

/**
 * What the pool did behind the surfaces, applied to them: an item routed by a
 * trigger tag or processed on another device is a row nothing else here would
 * take, and a capture made elsewhere one nothing else would place. Answers with
 * the captures that arrived.
 */
export function applying({
  api,
  state,
  sendingHere,
  rereadAll,
  stale,
  report,
}: AppliedDeps): (
  since: readonly Action[],
  more: boolean,
) => readonly ItemId[] {
  return (since, more) => {
    // Older than the page, some of what happened is not in it to apply.
    if (more) void readAfterReturn(state, api, true).catch(report);
    const sending = sendingHere();
    state.update((current) => caughtUp(current, since, sending));
    if (since.length > 0) stale();

    // An operation still to send settles its item on its own answer, and a
    // read now would overwrite the optimistic copy under it.
    const current = state.get();
    const { read, arrived } = heard(
      current,
      since,
      undrained(current.outbox),
      revising(current.outbox),
    );
    void rereadAll(read).catch(() => undefined);
    return arrived;
  };
}
