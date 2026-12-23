import type { ItemId } from "#api/types";
import { saidBy, Unauthenticated, Unreachable } from "../errors";
import type { Writable } from "../observable/observable";
import type { ClientStore } from "#ports/store";
import type { Applied } from "#state/applied";
import type { ClientState } from "#state/cache";
import type { Landed } from "./handler";
import {
  attemptable,
  type Drained,
  type Left,
  type Operation,
  type OperationId,
  type PendingOperation,
} from "./operations";
import { redrawn } from "./redrawn";
import { applyOperation, opposes, targetsOf } from "./registry";

export type Outbox = {
  /** Answers the entry's id, or nothing where it cancelled out or lost to one it opposed. */
  enqueue(operation: Operation): Promise<OperationId | undefined>;
  /**
   * Answers when to drain again, if anything is waiting on time: the soonest
   * lease it left alone lapses, or a landed entry the store kept is to be
   * removed again.
   */
  drain(): Promise<string | undefined>;
  dismiss(id: OperationId): Promise<void>;
  /**
   * Takes back every operation about this item that `matches` and nothing has
   * started sending, reversing what it drew. One already on its way is waited
   * for, so whatever is sent after this answers reaches the pool behind it.
   */
  recall(
    item: ItemId,
    matches: (operation: Operation) => boolean,
  ): Promise<void>;
  /** Which of these hydration read back, rather than this session enqueueing. */
  restored(ids: readonly OperationId[]): void;
  /** How it left, where it has left since this client held it. */
  left(id: OperationId): Drained | undefined;
  /** Whether this client has held it at any time. */
  held(id: OperationId): boolean;
  /** The items an operation this process has sent is about, its answer not yet drawn. */
  sendingHere(): ReadonlySet<ItemId>;
  /**
   * Removes from the store what landed here and the store would not let go
   * of, reporting what it still cannot: for a process about to end.
   */
  clearLanded(): Promise<void>;
  /**
   * The answers the pool gave about `items` outside the outbox, with what is
   * still to send about them drawn over again.
   */
  drawnOver(state: ClientState, items: readonly ItemId[]): ClientState;
};

export type OutboxDeps = {
  readonly state: Writable<ClientState>;
  readonly store: ClientStore;
  readonly send: (operation: Operation) => Promise<Landed>;
  /**
   * The item read back from the pool, for a refusal where the operation came
   * out of the store and has no reversal to run.
   */
  readonly reread: (item: ItemId) => Promise<void>;
  /** The items read back from the pool, for operations that landed somewhere other than here. */
  readonly rereadAll: (items: readonly ItemId[]) => Promise<void>;
  /**
   * An operation leaving the outbox for good — landed, or dismissed — its own
   * entry not yet out of it, so that entry claims nothing.
   */
  readonly released: (
    operation: Operation,
    leaving: OperationId,
  ) => Promise<void>;
  readonly report: (error: unknown) => void;
  readonly now: () => string;
  readonly mint: () => OperationId;
};

/**
 * Long enough that a slow upload is not taken over while it is still going;
 * short enough that a capture whose process died mid-send is not stranded.
 */
export const LEASE_MS = 60_000;

/**
 * How soon a landed entry the store would not remove is tried again: well
 * inside its lease, so a store that recovers clears it before another reader
 * of the store may take it up.
 */
const REMOVAL_RETRY_MS = 10_000;

function soonest(
  one: string | undefined,
  other: string | undefined,
): string | undefined {
  if (one === undefined) return other;
  if (other === undefined) return one;
  return one < other ? one : other;
}

function unleased(entry: PendingOperation): PendingOperation {
  const { until: _, ...rest } = entry;
  return rest;
}

const LANDED: Left = { kind: "landed" };
const DROPPED: Left = { kind: "dropped" };

export function createOutbox(deps: OutboxDeps): Outbox {
  /**
   * Reversals live here rather than in the store because a closure cannot be
   * written to disk. An operation read back from a durable store therefore has
   * none, and a refusal of one is settled by re-reading the item instead.
   */
  const drawings = new Map<OperationId, Applied>();
  const chains = new Map<string, Promise<void>>();
  /** Handed over the moment a drain schedules one, so a second drain cannot re-send it. */
  const handedOver = new Set<OperationId>();
  /** Handed over and then sent: past taking back. */
  const started = new Set<OperationId>();
  /** Taken back while handed over, so the drain waiting to send it lets it go. */
  const recalled = new Set<OperationId>();
  const restored = new Set<OperationId>();
  /** Every id this process has held, so a stale read of the store cannot bring one back. */
  const seen = new Set<OperationId>();
  /** The write of each entry still on its way to the store, so a drain can wait for it. */
  const writes = new Map<OperationId, Promise<void>>();
  /**
   * Landed here, and still in the store because removing it failed. Any reader
   * of the store would send it again, so its removal is tried again at every
   * drain, before anything else about its items is sent, and at the close.
   */
  const unremoved = new Map<
    OperationId,
    { readonly operation: Operation; readonly until?: string }
  >();
  const removing = new Map<OperationId, Promise<boolean>>();
  /**
   * Written before the update that takes an entry out, so whatever reads that
   * update already finds how it left.
   */
  const exits = new Map<OperationId, Drained>();

  /** A refused entry is still said as refused, whichever way it then leaves. */
  function ended(entry: PendingOperation, exit: Left): void {
    exits.set(
      entry.id,
      entry.state !== "refused"
        ? exit
        : entry.failure === undefined
          ? { kind: "refused" }
          : { kind: "refused", failure: entry.failure },
    );
  }

  function hold(entry: PendingOperation): void {
    seen.add(entry.id);
    deps.state.update((state) => ({
      ...state,
      outbox: state.outbox.some((held) => held.id === entry.id)
        ? state.outbox.map((held) => (held.id === entry.id ? entry : held))
        : [...state.outbox, entry],
    }));
  }

  /**
   * The state before the store, so an enqueue arriving during the write still
   * sees what it opposes. The write is kept where `stored` can wait for it: a
   * drain that leased against a store yet to hold the entry would read the
   * failed lease as another process's, and drop what only this one has.
   */
  function record(entry: PendingOperation): Promise<void> {
    hold(entry);
    const write = () => deps.store.writeOperation(entry);
    const previous = writes.get(entry.id) ?? Promise.resolve();
    const next = previous.then(write, write);
    writes.set(entry.id, next);
    void next
      .catch(() => undefined)
      .then(() => {
        if (writes.get(entry.id) === next) writes.delete(entry.id);
      });
    return next;
  }

  /** Once every write of this entry has reached the store, or failed to. */
  async function stored(id: OperationId): Promise<void> {
    await writes.get(id)?.catch(() => undefined);
  }

  /**
   * Out of the outbox with nothing here to release: another process landed it,
   * or the store never held it.
   */
  function forget(id: OperationId, exit: Left): void {
    exits.set(id, exit);
    drawings.delete(id);
    restored.delete(id);
    deps.state.update((state) => ({
      ...state,
      outbox: state.outbox.filter((entry) => entry.id !== id),
    }));
  }

  /**
   * The store is what other processes over it write to, so a drain reads it
   * back first. What this process enqueued is its own to describe; what it read
   * back from the store is whatever the store says now — landed by another
   * process and gone, refused by one, or leased by one and left alone — and
   * what another process has enqueued since is taken up.
   */
  async function fromStore(): Promise<void> {
    let held: readonly PendingOperation[];
    try {
      held = await deps.store.readOutbox();
    } catch (error) {
      deps.report(error);
      return;
    }

    const stored = new Map(held.map((entry) => [entry.id, entry]));
    const theirs = (id: OperationId) => restored.has(id) && !handedOver.has(id);
    const elsewhere: PendingOperation[] = [];

    deps.state.update((state) => {
      const kept = state.outbox.flatMap((entry) => {
        if (!theirs(entry.id)) return [entry];
        const now = stored.get(entry.id);
        if (now !== undefined) {
          if (now.state === "refused" && entry.state !== "refused") {
            elsewhere.push(entry);
          }
          return [now];
        }

        drawings.delete(entry.id);
        restored.delete(entry.id);
        ended(entry, LANDED);
        elsewhere.push(entry);
        return [];
      });
      const added = held.filter((entry) => !seen.has(entry.id));

      for (const entry of added) {
        seen.add(entry.id);
        restored.add(entry.id);
      }

      return { ...state, outbox: [...kept, ...added] };
    });

    await readBackOf(elsewhere);
  }

  /**
   * What left or was refused without this process sending it: its answer was
   * drawn somewhere else, so the pool is asked for it here. A read that fails leaves the cache
   * as it stands, as an unreachable pool does.
   */
  async function readBackOf(gone: readonly PendingOperation[]): Promise<void> {
    const targets = new Set(
      gone.flatMap((entry) => targetsOf(entry.operation)),
    );
    if (targets.size === 0) return;
    await deps.rereadAll([...targets]).catch(() => undefined);
  }

  /** Its bytes are let go first, so the update that drops it stops drawing them. */
  async function drop(
    id: OperationId,
    exit: Left,
    then: (state: ClientState) => ClientState = (state) => state,
  ): Promise<void> {
    const held = deps.state.get().outbox.find((entry) => entry.id === id);
    drawings.delete(id);
    restored.delete(id);

    await stored(id);
    await deps.store.removeOperation(id);
    if (held !== undefined) await deps.released(held.operation, id);

    const leaving = deps.state.get().outbox.find((entry) => entry.id === id);
    if (leaving !== undefined) ended(leaving, exit);
    leave(id, then);
  }

  /**
   * Out of the outbox, applying `then` in the same update: an entry that has
   * landed leaves as its answer is drawn, so nothing reading the state between
   * the two finds the item neither waiting nor settled.
   */
  function leave(
    id: OperationId,
    then: (state: ClientState) => ClientState,
  ): void {
    deps.state.update((state) =>
      then({
        ...state,
        outbox: state.outbox.filter((entry) => entry.id !== id),
      }),
    );
  }

  /**
   * The pool took it, so nothing after this point is a refusal. A store that
   * cannot let go of the entry still holds the bytes it names, which are kept
   * for whoever reads that entry back.
   */
  async function landedHere(
    entry: PendingOperation,
    landed: Landed,
    /** When the lease taken as the send began lapses. */
    until: string | undefined,
  ): Promise<void> {
    const revert =
      drawings.get(entry.id)?.undo ?? ((state: ClientState) => state);
    // An answer the client cannot draw is still the pool taking it: the
    // optimistic copy stands until something reads the item again.
    const settled = (state: ClientState): ClientState => {
      try {
        return drawnOver(
          landed.settle(state, revert),
          targetsOf(entry.operation),
        );
      } catch (error) {
        deps.report(error);
        return state;
      }
    };

    try {
      await drop(entry.id, LANDED, settled);
    } catch (error) {
      deps.report(error);
      unremoved.set(entry.id, {
        operation: entry.operation,
        ...(until === undefined ? {} : { until }),
      });
      exits.set(entry.id, LANDED);
      leave(entry.id, settled);
    }

    // After the settlement, so what they draw lands on the copy it left.
    for (const next of landed.next) {
      await enqueue(next).catch(deps.report);
    }
  }

  function removed(id: OperationId, operation: Operation): Promise<boolean> {
    const already = removing.get(id);
    if (already !== undefined) return already;

    const attempt = (async () => {
      try {
        await deps.store.removeOperation(id);
      } catch {
        // The landing reported the failure, and the close reports one that
        // never cleared: a retry on a timer would otherwise say it every time.
        return false;
      }
      unremoved.delete(id);
      await deps.released(operation, id);
      return true;
    })().finally(() => removing.delete(id));
    removing.set(id, attempt);
    return attempt;
  }

  /** Whether nothing that landed here is left in the store about `targets`, or about anything. */
  async function cleared(targets?: readonly ItemId[]): Promise<boolean> {
    const about = [...unremoved].filter(
      ([, { operation }]) =>
        targets === undefined ||
        targetsOf(operation).some((target) => targets.includes(target)),
    );
    const outcomes = await Promise.all(
      about.map(([id, { operation }]) => removed(id, operation)),
    );
    return outcomes.every(Boolean);
  }

  /** When a removal the store refused is to be tried again, if one is waiting. */
  function retried(): string | undefined {
    if (unremoved.size === 0) return undefined;
    const now = Date.parse(deps.now());
    let soonest = now + REMOVAL_RETRY_MS;
    // A send can use most of its lease, so the last try before the lease
    // lapses is counted from the lease, not from the landing.
    for (const { until } of unremoved.values()) {
      if (until === undefined) continue;
      const last = Date.parse(until) - REMOVAL_RETRY_MS;
      if (last > now && last < soonest) soonest = last;
    }
    return new Date(soonest).toISOString();
  }

  /**
   * What is still to send about `items` drawn again over an answer about them,
   * each undo this process holds now taking that answer as its base.
   */
  function drawnOver(
    state: ClientState,
    items: readonly ItemId[],
  ): ClientState {
    const next = redrawn(state, items, (id) => drawings.get(id));
    for (const [id, applied] of next.drawn) {
      if (drawings.has(id)) drawings.set(id, applied);
    }
    return next.state;
  }

  async function enqueue(given: Operation): Promise<OperationId | undefined> {
    // Its own copy, taken before anything is applied: the caller may change
    // what it handed over, and what cannot be copied is refused here rather
    // than by whichever store would have failed to hold it.
    const operation = structuredClone(given);
    const at = deps.now();
    const opposed = deps.state.get().outbox.filter(
      (held) =>
        held.state !== "sending" &&
        // A drain hands an operation over a turn before it is recorded as
        // sending, and what has been handed over cannot be taken back.
        !handedOver.has(held.id) &&
        opposes(held.operation, operation),
    );

    // The stamp the person's device made when they acted is the key, so an
    // operation they made earlier does not win by arriving later.
    if (opposed.some((held) => held.at > at)) return undefined;

    const applied = applyOperation(deps.state.get(), operation, at);
    deps.state.set(applied.state);

    // Neither reached the pool, and applying this one reversed the other, so
    // the pool is already right and there is nothing left to send.
    if (opposed.length > 0) {
      for (const held of opposed) await drop(held.id, DROPPED);
      return undefined;
    }

    const entry: PendingOperation = {
      id: deps.mint(),
      operation,
      at,
      state: "pending",
    };
    drawings.set(entry.id, applied);
    try {
      await record(entry);
    } catch (error) {
      // Opposed during the write, it was settled by what opposed it. Drawn
      // again over a landing during the write, it goes back to that answer.
      const drawn = drawings.get(entry.id);
      if (drawn !== undefined) {
        deps.state.update(drawn.undo);
        forget(entry.id, DROPPED);
      }
      throw error;
    }
    return entry.id;
  }

  async function send(entry: PendingOperation): Promise<void> {
    await stored(entry.id);
    const now = deps.now();
    const until = new Date(Date.parse(now) + LEASE_MS).toISOString();
    const leased = await deps.store.leaseOperation(entry.id, now, until);

    // Another process got there first: the store's word on it is taken over
    // this one's, and it is left to whoever holds it.
    if (leased === undefined) {
      const theirs = (await deps.store.readOutbox()).find(
        (held) => held.id === entry.id,
      );
      if (theirs === undefined) {
        forget(entry.id, LANDED);
        await readBackOf([entry]);
      } else {
        const drewIt = !restored.has(entry.id);
        restored.add(entry.id);
        hold(theirs);
        if (theirs.state === "refused") await takeBack(entry, drewIt);
      }
      return;
    }

    hold(leased);

    let landed: Landed;
    try {
      landed = await deps.send(entry.operation);
    } catch (error) {
      /**
       * The failure is written before anything is undone, and if the write
       * fails the entry goes back to what the store still holds, so memory and
       * store agree and the undo is still there for the next attempt.
       */
      const recordFailure = async (next: PendingOperation): Promise<void> => {
        try {
          await record(next);
        } catch (writeError) {
          hold(leased);
          throw writeError;
        }
      };

      // A door that is shut parks the entry exactly as silence does. Marking it
      // refused would be terminal, and a session that lapsed while the shell was
      // away would burn every capture waiting behind it.
      if (error instanceof Unreachable || error instanceof Unauthenticated) {
        await recordFailure({
          ...unleased(entry),
          state: "unreachable",
          failure: saidBy(error),
        });
        return;
      }

      await recordFailure({
        ...unleased(entry),
        state: "refused",
        failure: saidBy(error),
      });

      await takeBack(entry, !restored.has(entry.id));
      return;
    }

    await landedHere(entry, landed, leased.until);
  }

  /**
   * What a refused entry drew is taken back: by its undo where this process
   * drew it, and otherwise by reading its items again. A failed re-read leaves
   * the cache as it stands, which is what an unreachable pool leaves anyway.
   */
  async function takeBack(
    entry: PendingOperation,
    drewIt: boolean,
  ): Promise<void> {
    if (drewIt) {
      const undo = drawings.get(entry.id)?.undo;
      if (undo !== undefined) deps.state.update(undo);
      drawings.delete(entry.id);
      return;
    }
    for (const target of targetsOf(entry.operation)) {
      await deps.reread(target).catch(() => undefined);
    }
  }

  /**
   * Operations against one item drain in order, so a tag never overtakes its
   * capture. One about several items waits for every one of them.
   */
  function chain(targets: readonly string[], work: () => Promise<void>): void {
    const previous = Promise.allSettled(
      targets.map((target) => chains.get(target) ?? Promise.resolve()),
    );
    const next = previous.then(work);

    for (const target of targets) chains.set(target, next);
    const unchained = () => {
      for (const target of targets) {
        if (chains.get(target) === next) chains.delete(target);
      }
    };
    void next.then(unchained, unchained);
  }

  /**
   * Re-scans after every wave, so an operation enqueued while this drain was
   * running still goes. `attempted` is what stops an unreachable one being
   * retried forever inside a single drain.
   */
  async function drain(): Promise<string | undefined> {
    const attempted = new Set<OperationId>();
    /** Items an operation's store call failed on: what follows it on one waits for the next drain. */
    const failed = new Set<string>();
    let leased: string | undefined;

    function wave(eligible: (entry: PendingOperation) => boolean): void {
      const now = deps.now();

      for (const entry of deps.state.get().outbox) {
        if (!eligible(entry)) continue;
        if (handedOver.has(entry.id) || attempted.has(entry.id)) continue;
        if (!attemptable(entry, now)) {
          if (
            entry.state === "sending" &&
            entry.until !== undefined &&
            (leased === undefined || entry.until < leased)
          ) {
            leased = entry.until;
          }
          continue;
        }

        attempted.add(entry.id);
        handedOver.add(entry.id);
        const targets = targetsOf(entry.operation);
        chain(targets, async () => {
          try {
            if (recalled.has(entry.id)) return;
            if (targets.some((target) => failed.has(target))) return;
            // Sent behind a landed entry still in the store, it could be
            // overtaken by that entry sent again from there.
            if (unremoved.size > 0 && !(await cleared(targets))) {
              for (const target of targets) failed.add(target);
              return;
            }
            started.add(entry.id);
            await send(entry);
          } catch (error) {
            for (const target of targets) failed.add(target);
            deps.report(error);
          } finally {
            handedOver.delete(entry.id);
            started.delete(entry.id);
            recalled.delete(entry.id);
          }
        });
      }
    }

    // What this process enqueued is handed over before anything yields, so an
    // opposing enqueue arriving meanwhile cannot take it back. What came out of
    // the store is handed over only once the store has been asked again, since
    // another process may have landed or leased it since.
    wave((entry) => !restored.has(entry.id));
    await fromStore();
    await cleared();

    for (;;) {
      wave(() => true);
      if (chains.size === 0) return soonest(leased, retried());
      await Promise.allSettled([...chains.values()]);
    }
  }

  async function recall(
    item: ItemId,
    matches: (operation: Operation) => boolean,
  ): Promise<void> {
    const unsent = deps.state
      .get()
      .outbox.filter(
        (entry) =>
          entry.state !== "sending" &&
          entry.state !== "refused" &&
          !started.has(entry.id) &&
          targetsOf(entry.operation).includes(item) &&
          matches(entry.operation),
      );

    for (const entry of unsent) {
      if (handedOver.has(entry.id)) recalled.add(entry.id);
      const undo = drawings.get(entry.id)?.undo;
      if (undo !== undefined) deps.state.update(undo);
      await drop(entry.id, DROPPED);
      if (undo === undefined) await deps.reread(item).catch(() => undefined);
    }

    await chains.get(item)?.catch(() => undefined);
  }

  return {
    enqueue,
    drain,
    dismiss: (id) => drop(id, DROPPED),
    recall,
    sendingHere: () =>
      new Set(
        deps.state
          .get()
          .outbox.filter((entry) => started.has(entry.id))
          .flatMap((entry) => targetsOf(entry.operation)),
      ),
    drawnOver,
    async clearLanded() {
      await cleared();
      for (const id of unremoved.keys()) {
        deps.report(
          new Error(
            `operation ${id} reached the pool, but the store still holds it, so a later reader of the store may send it again`,
          ),
        );
      }
    },
    restored: (ids) => {
      for (const id of ids) {
        seen.add(id);
        restored.add(id);
      }
    },
    left: (id) => exits.get(id),
    held: (id) => seen.has(id),
  };
}
