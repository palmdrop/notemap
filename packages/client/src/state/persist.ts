import {
  distinctUntilChanged,
  filter,
  map,
  pairwise,
  startWith,
  type Subscription,
} from "rxjs";

import type { Item, ItemId } from "#api/types";
import type { Writable } from "../observable/observable";
import type { ClientStore } from "#ports/store";
import type { ClientState } from "./cache";

export type Persisting = {
  /** Stops following the cache, and answers once every write already queued has reached the store. */
  stop(): Promise<void>;
};

/**
 * Each collection's writes one after another, so a durable adapter sees them
 * in the order they happened. The store follows the cache, so a write that
 * fails is reported and dropped rather than stopping the ones after it.
 */
function inOrder(report: (error: unknown) => void) {
  let tail: Promise<void> = Promise.resolve();
  return {
    add(write: () => Promise<void>): void {
      tail = tail.then(write).catch(report);
    },
    done: () => tail,
  };
}

type Queue = ReturnType<typeof inOrder>;

/**
 * Follows the cache into the store as it changes, rather than making every path
 * that touches an item remember to write it. `hydrated` is what came out of the
 * store, which is the one thing that must not be written back into it.
 */
export function persist(
  state: Writable<ClientState>,
  store: ClientStore,
  hydrated: ClientState,
  report: (error: unknown) => void,
): Persisting {
  const queues: Queue[] = [];
  const following: Subscription[] = [];

  function queued(): Queue {
    const queue = inOrder(report);
    queues.push(queue);
    return queue;
  }

  following.push(persistItems(state, store, hydrated, queued()));
  following.push(
    whole(
      state,
      (current) => current.tags,
      (tags) => store.writeTags(tags),
      hydrated,
      queued(),
    ),
    whole(
      state,
      (current) => current.destinations,
      (destinations) => store.writeDestinations(destinations),
      hydrated,
      queued(),
    ),
    whole(
      state,
      (current) => current.templates,
      (templates) => store.writeTemplates(templates),
      hydrated,
      queued(),
    ),
    whole(
      state,
      (current) => current.poolSettings,
      (poolSettings) => store.writePoolSettings(poolSettings),
      hydrated,
      queued(),
    ),
    whole(
      state,
      (current) => current.destinationKinds,
      (kinds) => store.writeDestinationKinds(kinds),
      hydrated,
      queued(),
    ),
    whole(
      state,
      (current) => current.pool,
      async (pool) => {
        if (pool !== undefined) await store.writePoolIdentity(pool);
      },
      hydrated,
      queued(),
    ),
  );

  return {
    async stop() {
      for (const subscription of following) subscription.unsubscribe();
      await Promise.all(queues.map((queue) => queue.done()));
    },
  };
}

/** A read cache is replaced whole, so there is nothing to diff. */
function whole<T>(
  state: Writable<ClientState>,
  read: (current: ClientState) => T,
  write: (value: T) => Promise<void>,
  hydrated: ClientState,
  queue: Queue,
): Subscription {
  const held = read(hydrated);

  return state.changes
    .pipe(
      map(read),
      distinctUntilChanged(),
      // Skips the first value only where it is the very object hydration read,
      // which is already in the store. Counting emissions instead would drop
      // the first real write of a subscription that arrived a tick late, and a
      // later value that happens to equal the hydrated one, such as nothing at
      // all after a sign-out, is still a change to write.
      filter((value, at) => at > 0 || value !== held),
    )
    .subscribe((value) => {
      queue.add(() => write(value));
    });
}

function persistItems(
  state: Writable<ClientState>,
  store: ClientStore,
  hydrated: ClientState,
  queue: Queue,
): Subscription {
  return state.changes
    .pipe(
      map((current) => current.items),
      distinctUntilChanged(),
      // Seeded with what the store answered, so an eviction made during
      // hydration reaches it.
      startWith(hydrated.items),
      pairwise(),
    )
    .subscribe(([before, after]) => {
      queue.add(() => write(store, before, after));
    });
}

async function write(
  store: ClientStore,
  before: ReadonlyMap<ItemId, Item>,
  after: ReadonlyMap<ItemId, Item>,
): Promise<void> {
  const changed = [...after.values()].filter(
    (item) => before.get(item.id) !== item,
  );
  const gone = [...before.keys()].filter((id) => !after.has(id));

  if (changed.length > 0) await store.writeItems(changed);
  if (gone.length > 0) await store.removeItems(gone);
}
