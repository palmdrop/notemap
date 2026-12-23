import type { ClientState } from "#state/cache";
import type { Writable } from "../observable/observable";
import type { Drained, Operation, OperationId } from "./operations";
import { classifies } from "./registry";
import type { Outbox } from "./outbox";

export type DrainingDeps = {
  readonly outbox: Outbox;
  readonly state: Writable<ClientState>;
  /** The hydrated cache: nothing is enqueued or drained before it. */
  readonly ready: Promise<void>;
  readonly closing: AbortSignal;
  readonly now: () => string;
  /** Read again after a drain that sent anything. */
  readonly counts: { load(): Promise<unknown> };
  /** Read again after a drain that sent a classification. */
  readonly tags: { load(): Promise<unknown> };
};

export type Draining = {
  /**
   * Queued rather than concurrent, so awaiting a drain means every mutation
   * made before it has been attempted — including the drain a mutation starts
   * on its own and nobody holds.
   */
  drain(): Promise<void>;
  /** Enqueued, and a drain started that nobody waits on. */
  mutate(operation: Operation): Promise<OperationId | undefined>;
  /** What the outbox sends, noted so the drain knows what to read again after. */
  sent(operation: Operation): void;
  /**
   * A drain's own requests are evidence of reach, so an operation that sends
   * two and fails on the second reports the pool as back and then gone again.
   * A return inside a drain therefore rides it rather than starting another,
   * which would send the pair again at once and go on doing so.
   */
  ridden(): Promise<void>;
  /** How the operation left the outbox, or that it stays in it refused. */
  drained(operation: OperationId): Promise<Drained>;
  /** No drain started from here on, and the last one settled. */
  stop(): Promise<void>;
};

export function createDraining({
  outbox,
  state,
  ready,
  closing,
  now,
  counts,
  tags,
}: DrainingDeps): Draining {
  let classified = false;

  /** Whether a drain sent anything, which is whether what the pool counts may have moved. */
  let sentAny = false;

  let refreshing = 0;

  /**
   * Classification that reached the pool changes what is in use, and the pool
   * answering it is proof of reach — so the set is read again, once per drain
   * rather than once per operation: a backlog of eight tags is one question.
   * Failing that read leaves the last answer standing, which is what an
   * unreachable pool leaves anyway.
   */
  async function drainAndRefresh(): Promise<void> {
    refreshing += 1;
    try {
      const leased = await outbox.drain();
      if (leased !== undefined) drainWhenLapsed(leased);
      // Inside the drain, as the tags are: a read answered is proof of reach,
      // and a return it caused rides this drain rather than starting another.
      if (sentAny) {
        sentAny = false;
        await counts.load().catch(() => undefined);
      }
      if (!classified) return;

      classified = false;
      await tags.load().catch(() => undefined);
    } finally {
      refreshing -= 1;
    }
  }

  let draining: Promise<void> = ready;

  function drain(): Promise<void> {
    // One asked for after the close, as the opening drain can be, would lease
    // what the store holds from under the next client over it.
    if (closing.aborted) return draining;
    draining = draining.then(drainAndRefresh, drainAndRefresh);
    return draining;
  }

  // An operation another process is sending is left alone until its lease
  // lapses, and nothing else would drain again at that moment.
  let lapsing: ReturnType<typeof setTimeout> | undefined;

  function drainWhenLapsed(until: string): void {
    clearTimeout(lapsing);
    if (closing.aborted) return;
    lapsing = setTimeout(
      () => {
        lapsing = undefined;
        void drain();
      },
      Math.max(0, Date.parse(until) - Date.parse(now())),
    );
  }

  return {
    drain,

    async mutate(operation) {
      await ready;
      const id = await outbox.enqueue(operation);
      void drain();
      return id;
    },

    sent(operation) {
      classified ||= classifies(operation);
      sentAny = true;
    },

    ridden: () => (refreshing === 0 ? drain() : draining),

    drained: (operation) =>
      ready.then(
        () =>
          new Promise<Drained>((done, fail) => {
            if (!outbox.held(operation)) {
              fail(new Error(`operation ${operation} was never held here`));
              return;
            }
            const settled = (current: ClientState): Drained | undefined => {
              const entry = current.outbox.find(({ id }) => id === operation);
              if (entry === undefined) return outbox.left(operation);
              if (entry.state !== "refused") return undefined;
              return entry.failure === undefined
                ? { kind: "refused" }
                : { kind: "refused", failure: entry.failure };
            };
            const now = settled(state.get());
            if (now !== undefined) {
              done(now);
              return;
            }
            const watching = state.changes.subscribe((current) => {
              const answer = settled(current);
              if (answer === undefined) return;
              done(answer);
              queueMicrotask(() => watching.unsubscribe());
            });
          }),
      ),

    stop() {
      clearTimeout(lapsing);
      return draining.catch(() => undefined);
    },
  };
}
