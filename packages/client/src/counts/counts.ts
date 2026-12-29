import { answered, type Api } from "#api/http";
import type { Counts } from "#api/types";
import { derived, writable } from "../observable/observable";
import { combineLatest, type Observable } from "rxjs";

/**
 * How much the pool holds, as it last answered. The client reads it again on
 * its own whenever something it can see may have changed it: its own work
 * draining, the log showing the pool did something, or this device's day
 * turning. Reading it when the pool comes into reach is the caller's, as it is
 * for the other reads a surface needs on every screen.
 */
export interface CountsApi {
  /** The items the queue holds. Absent until the pool has answered once. */
  readonly queue: Observable<number | undefined>;
  /**
   * The items captured since this device's midnight. Absent until the pool has
   * answered once, and from the turn of the day until it answers for the new one.
   */
  readonly capturedToday: Observable<number | undefined>;
  load(): Promise<Counts>;
}

export type CountsDeps = {
  readonly api: Api;
  /** The clock "today" is read against. */
  readonly now: () => Date;
};

/** The start of the day this device is in, which is what "today" means to a person. */
function midnight(now: Date): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return start.toISOString();
}

// A device asleep holds a timer back by as long as it slept, and a shell left
// in front while it slept is not watched again on waking.
const LOOKED_AT_EVERY = 60_000;

function untilTomorrow(now: Date): number {
  const next = new Date(now);
  next.setDate(next.getDate() + 1);
  next.setHours(0, 0, 0, 0);
  return next.getTime() - now.getTime();
}

type Answered = { readonly counts: Counts; readonly since: string };

/** The controls the client owns: when to read again is its business, not a shell's. */
export type HeldCounts = CountsApi & {
  /** Reads again, once however often it is asked while a read is out. */
  stale(): void;
  /**
   * Looks at the clock now rather than waiting on the timer. Does nothing
   * before the first read.
   */
  watched(): void;
  /** Arms no turn of the day from here on, and clears the one armed. */
  stop(): void;
};

/**
 * Held in memory and never persisted: a count is about now, and one read back
 * from yesterday's store would say something the pool no longer holds.
 */
export function createCounts(deps: CountsDeps): HeldCounts {
  const held = writable<Answered | undefined>(undefined);
  const today = writable(midnight(deps.now()));
  let reading: Promise<Counts> | undefined;
  let again = false;
  let turning: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  function armTurn(): void {
    clearTimeout(turning);
    turning = undefined;
    if (stopped) return;
    turning = setTimeout(
      turn,
      Math.min(untilTomorrow(deps.now()), LOOKED_AT_EVERY),
    );
  }

  function turn(): void {
    clearTimeout(turning);
    turning = undefined;
    const now = midnight(deps.now());
    if (now === today.get()) {
      armTurn();
      return;
    }
    today.set(now);
    stale();
  }

  async function read(): Promise<Counts> {
    const since = midnight(deps.now());
    today.set(since);
    armTurn();
    const counts = await answered(
      deps.api.GET("/v1/counts", { params: { query: { since } } }),
    );
    held.set({ counts, since });
    return counts;
  }

  function load(): Promise<Counts> {
    if (reading !== undefined) {
      again = true;
      return reading;
    }

    reading = read().finally(() => {
      reading = undefined;
      if (!again) return;
      again = false;
      void load().catch(() => undefined);
    });
    return reading;
  }

  function stale(): void {
    void load().catch(() => undefined);
  }

  return {
    queue: derived(held.changes, (answer) => answer?.counts.queue),
    capturedToday: derived(
      combineLatest([held.changes, today.changes]),
      ([answer, day]) =>
        answer?.since === day ? answer.counts.captured : undefined,
    ),
    load,
    stale,
    watched() {
      if (turning !== undefined) turn();
    },
    stop() {
      stopped = true;
      clearTimeout(turning);
      turning = undefined;
    },
  };
}
