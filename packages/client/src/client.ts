import { combineLatest, distinctUntilChanged, filter, map, skip } from "rxjs";
import { v7 as uuidv7 } from "uuid";

import { createActions } from "./actions/actions";
import { createCounts } from "./counts/counts";
import { createApi, answered } from "#api/http";
import type { AssetId, Item, ItemId, PoolIdentity } from "#api/types";
import { namedBy, releasedBy } from "#assets/assets";
import { reclaim } from "#assets/reclaim";
import { envelopeFor, optimisticItem } from "#capture/envelope";
import { attached, attachmentsIn } from "#capture/attachments";
import { saidAs, saidIn } from "#capture/says";
import {
  PoolChanged,
  readRefusal,
  Refused,
  saidBy,
  Unreachable,
} from "./errors";
import { derived, writable, type Writable } from "./observable/observable";
import { createDestinations } from "./destinations/destinations";
import { createPoolSettings } from "./settings/settings";
import { createUnfurl } from "./unfurl/unfurl";
import { createTemplates } from "./templates/templates";
import { createOutbox, LEASE_MS } from "#outbox/outbox";
import { sendOperation } from "#outbox/registry";
import { classifies, type OperationId } from "#outbox/operations";
import { editing, undrained, waiting } from "#outbox/undrained";
import { reachability } from "./pool/reachability";
import type { Transport } from "#ports/transport";
import { createRouting } from "./routing/routing";
import { MAX_BATCH } from "#state/batches";
import { hydrate } from "#state/hydrate";
import { persist, type Persisting } from "#state/persist";
import { retained } from "#state/retention";
import { readBack } from "#state/read-back";
import {
  cached,
  emptyState,
  forgotten,
  rebuilt,
  settle,
  settledDestination,
  settledTemplate,
  withBlob,
  type ClientState,
} from "#state/cache";
import { caughtUp, heard } from "#state/catching-up";
import { drawnFrom, fromCache, reading } from "#state/pages";
import { processed, holding } from "#state/summaries";
import { sameFilter, WHOLE, type Surface } from "#state/filters";
import { createSessions } from "./session/session";
import { createSources } from "./sources/sources";
import { createStorage } from "./storage/storage";
import { createTags } from "./tags/tags";
import { createAccounts } from "./accounts/accounts";
import { createTokens } from "./tokens/tokens";
import { enter, loadMore, PAGE, readAfterReturn } from "./surfaces/reads";
import type { Client, ClientConfig, ListState } from "./types";

function copied(file: File): Promise<File> {
  return file
    .arrayBuffer()
    .then((bytes) => new File([bytes], file.name, { type: file.type }));
}

/** A projection rebuilds its array every time, so identity alone never matches. */
function sameList(one: ListState, other: ListState): boolean {
  return (
    one.loading === other.loading &&
    one.order === other.order &&
    one.by === other.by &&
    sameFilter(one.filter, other.filter) &&
    one.more === other.more &&
    one.fromCache === other.fromCache &&
    one.failure === other.failure &&
    one.items.length === other.items.length &&
    one.items.every((item, at) => item === other.items[at])
  );
}

/**
 * A 5xx is not evidence of reach: `undecided` reads one as a socket that never
 * opened. Except a 503 in the daemon's own error grammar, which only the daemon
 * writes: it is there, asking for the request again. A 401 is the opposite of
 * a 5xx — the daemon is plainly there — and it is the only notice a client gets
 * that a credential lapsed, since nothing announces an expiry.
 */
function reporting(
  transport: Transport,
  answered: (reached: boolean) => void,
  lapsed: () => void,
): Transport {
  return {
    ...transport,
    async fetch(request) {
      try {
        const response = await transport.fetch(request);
        answered(response.status < 500 || (await askedAgain(response)));
        if (response.status === 401) lapsed();
        return response;
      } catch (error) {
        answered(false);
        throw error;
      }
    },
  };
}

async function askedAgain(response: Response): Promise<boolean> {
  if (response.status !== 503) return false;
  try {
    const body = (await response.clone().json()) as {
      error?: { code?: unknown };
    };
    return typeof body.error?.code === "string";
  } catch {
    return false;
  }
}

/** A set is rebuilt on every state change, so identity alone never matches. */
function sameIds(
  one: ReadonlySet<ItemId>,
  other: ReadonlySet<ItemId>,
): boolean {
  return one.size === other.size && [...one].every((id) => other.has(id));
}

function listOf(
  state: ClientState,
  surface: Surface,
  answering: boolean,
): ListState {
  const page = reading(state, surface);
  const drawn = fromCache(page);
  // Until the pool answers or fails to, what the cache holds stands in for the
  // first page and no more of it. A pool found out of reach has failed to,
  // whatever its read is still waiting on.
  const whole = page.failure !== undefined || !answering;
  const items = drawn
    ? drawnFrom(state, surface).slice(0, whole ? undefined : PAGE)
    : page.ids
        .map((id) => state.items.get(id))
        .filter((item): item is Item => item !== undefined);

  return {
    items,
    order: page.order,
    by: page.by,
    filter: page.filter ?? WHOLE,
    loading: page.loading,
    more: !page.exhausted,
    fromCache: drawn,
    ...(page.failure === undefined ? {} : { failure: page.failure }),
  };
}

/**
 * Under the outbox's own lease, so an operation cannot still be on the wire
 * when another process is free to take it and send it a second time.
 */
const TIMEOUT_MS = 30_000;

/** Long for `GET /v1/health`, and short for a person looking at a shell that says nothing. */
const PROBE_TIMEOUT_MS = 3_000;

/** What one read of several items may name. */
const MOST_IDS = 100;

function timeoutOf(config: ClientConfig): number {
  const timeout = config.timeout ?? TIMEOUT_MS;
  if (timeout >= LEASE_MS) {
    throw new RangeError(
      `a request's timeout must stay under the outbox's lease of ${String(LEASE_MS)}ms, and ${String(timeout)}ms does not`,
    );
  }
  return timeout;
}

export function createClient(config: ClientConfig): Client {
  const { transport, store } = config;
  const timeout = timeoutOf(config);
  const probeTimeout = config.probeTimeout ?? PROBE_TIMEOUT_MS;
  const now = config.now ?? (() => new Date().toISOString());
  // Inverted: `getTimezoneOffset` counts minutes *behind* UTC, and the domain
  // counts them east of it.
  const utcOffsetNow =
    config.utcOffset ?? (() => -new Date().getTimezoneOffset());
  const report = config.onError ?? (() => undefined);
  const unretained = writable<ClientState>(emptyState());
  // Every state change passes through here, so no path can forget retention.
  const state: Writable<ClientState> = {
    get: () => unretained.get(),
    set: (value) => unretained.set(retained(value)),
    update: (change) =>
      unretained.update((current) => retained(change(current))),
    changes: unretained.changes,
  };
  const reach = reachability((quick) => askedHealth(quick), now);

  // The sessions object needs the api, and the api needs to tell it about a
  // 401, so the notice goes through a binding rather than through either.
  let noticeLapsed = (): void => undefined;
  const closing = new AbortController();
  const api = createApi(
    reporting(transport, reach.answered, () => {
      noticeLapsed();
    }),
    { signal: closing.signal, timeout },
  );

  const sessions = createSessions({
    api,
    forget: () =>
      after(() => {
        state.update(forgotten);
      }),
  });

  noticeLapsed = sessions.lapsed;

  // What the pool did behind the surfaces, applied to them: an item routed by
  // a trigger tag or processed on another device is a row nothing else here
  // would take, and a capture made elsewhere one nothing else would place.
  const actions = createActions({
    api,
    report,
    applied: (since, more) => {
      // Older than the page, some of what happened is not in it to apply.
      if (more) void readAfterReturn(state, api, true).catch(report);
      const sending = outbox.sendingHere();
      state.update((current) => caughtUp(current, since, sending));
      if (since.length > 0) counts.stale();

      // An operation still to send settles its item on its own answer, and a
      // read now would overwrite the optimistic copy under it.
      const current = state.get();
      const { read, arrived } = heard(
        current,
        since,
        undrained(current.outbox),
        editing(current.outbox),
      );
      void rereadAll(read).catch(() => undefined);
      return arrived;
    },
  });

  /** The largest file this install takes, once the pool has said. */
  let maxUpload: number | undefined;
  /** Whether the pool has answered since the limit was forgotten, so a daemon without the route is not asked every probe. */
  let limitsAnswered = false;
  /** Moved on whenever the limit is forgotten, so an answer to an earlier question is not written over the reset. */
  let limitsAsked = 0;
  /** Which of those questions is out, so a probe and a sign-in landing together ask once. */
  let limitsAsking: number | undefined;

  function forgetLimits(): void {
    maxUpload = undefined;
    limitsAnswered = false;
    limitsAsked += 1;
  }

  // In the pool's own words, rather than when the drain sends the file, which
  // may be days after the person has moved on.
  function refused(file: File): Refused | undefined {
    return maxUpload !== undefined && file.size > maxUpload
      ? readRefusal({ error: { code: "asset-too-large", max: maxUpload } })
      : undefined;
  }

  // Asked only where it can be answered: a `401` from anywhere reads as a
  // session that lapsed, and drops the cache with it.
  async function askedLimits(): Promise<void> {
    const session = sessions.get();
    if (!session.known || (session.required && !session.signedIn)) return;
    if (limitsAnswered || limitsAsking === limitsAsked) return;

    const asking = limitsAsked;
    limitsAsking = asking;
    try {
      const limits = await answered(api.GET("/v1/assets/limits"));
      if (asking !== limitsAsked) return;
      maxUpload = limits.maxUpload;
      limitsAnswered = true;
    } catch (error) {
      if (asking === limitsAsked && error instanceof Refused) {
        limitsAnswered = true;
      }
    } finally {
      if (limitsAsking === asking) limitsAsking = undefined;
    }
  }

  const onSession = sessions.changes
    .pipe(
      map(
        (session) => session.known && (session.signedIn || !session.required),
      ),
      distinctUntilChanged(),
    )
    .subscribe((answerable) => {
      if (!answerable) {
        forgetLimits();
        return;
      }
      void askedLimits();
      // Signing in moves nothing reach notices, the daemon having answered all
      // along, so what waited at the shut door is sent from here.
      void drain();
    });

  // The watcher keeps its own tempo, and only the gates are the client's to
  // hold: it asks nothing while nobody is reading and nothing while the pool
  // is not answering.
  /** Whether the pool answers, apart from when it last did. */
  const answering = reach.changes.pipe(
    map((mark) => mark.yes),
    distinctUntilChanged(),
  );

  const onReach = answering.subscribe((yes) => actions.answering(yes));

  /**
   * Hydration is started here and waited on by everything that touches state,
   * so no caller can observe a half-read cache. A store that cannot be read
   * leaves a cold client rather than a dead one, which is why this cannot be
   * allowed to reject: a rejected `ready` is a client where nothing works.
   */
  let persisting: Persisting | undefined;
  const ready = hydrate(state, store, report)
    .catch((error: unknown) => {
      report(error);
      return state.get();
    })
    .then((hydrated) => {
      outbox.restored(hydrated.outbox.map((held) => held.id));
      // Closed while the store was read, there is nothing to follow.
      if (!closing.signal.aborted) {
        persisting = persist(state, store, hydrated, report);
      }
      // Not waited on: a client whose store cannot be walked is a client, and
      // nothing a caller does next depends on the bytes being gone.
      void reclaim(store, hydrated.outbox, Date.parse(now())).catch(report);
    });

  function after<T>(work: () => T | Promise<T>): Promise<T> {
    return ready.then(work);
  }

  function isThePoolWeCached(identity: PoolIdentity | undefined): void {
    if (identity === undefined) return;

    const ours = state.get().pool;
    if (ours === identity) return;

    state.update((current) =>
      ours === undefined
        ? { ...current, pool: identity }
        : rebuilt(current, identity),
    );
    if (ours !== undefined) report(new PoolChanged(ours, identity));
  }

  async function askedHealth(quick: boolean): Promise<{
    readonly yes: boolean;
    readonly version?: string;
  }> {
    try {
      const health = await answered(
        api.GET(
          "/v1/health",
          quick ? { signal: AbortSignal.timeout(probeTimeout) } : {},
        ),
      );
      const ours = state.get().pool;
      if (
        ours !== undefined &&
        health.pool !== undefined &&
        health.pool !== ours
      ) {
        forgetLimits();
      }
      isThePoolWeCached(health.pool);
      void askedLimits();
      return { yes: true, version: health.version };
    } catch (error) {
      // A refusal is still the pool answering. Only silence is not.
      return { yes: !(error instanceof Unreachable) };
    }
  }

  function bytesOf(asset: AssetId): string {
    return state.get().blobs.get(asset)?.url ?? transport.assetUrl(asset);
  }

  const tags = createTags({
    api,
    inUse: derived(state.changes, (current) => current.tags),
    cached: (held) =>
      after(() => state.update((current) => ({ ...current, tags: held }))),
  });

  let classified = false;

  /** Whether a drain sent anything, which is whether what the pool counts may have moved. */
  let sent = false;

  const counts = createCounts({ api });

  async function fetched(id: ItemId): Promise<Item | undefined> {
    try {
      return await answered(
        api.GET("/v1/items/{id}", { params: { path: { id } } }),
      );
    } catch (error) {
      if (error instanceof Refused && error.code === "no-such-item") {
        return undefined;
      }
      throw error;
    }
  }

  /** The read-back of `ids`, against what is still to send as it lands. */
  function readBackOf(ids: readonly ItemId[], answered: readonly Item[]): void {
    state.update((current) =>
      readBack(current, ids, answered, undrained(current.outbox)),
    );
  }

  async function reread(id: ItemId): Promise<void> {
    const item = await fetched(id);
    readBackOf([id], item === undefined ? [] : [item]);
  }

  /**
   * In as few requests as the pool allows, read back together once every one
   * has answered: one that fails leaves the cache as it stands.
   */
  async function rereadAll(ids: readonly ItemId[]): Promise<void> {
    const chunks: (readonly ItemId[])[] = [];
    for (let from = 0; from < ids.length; from += MOST_IDS) {
      chunks.push(ids.slice(from, from + MOST_IDS));
    }
    const answers = await Promise.all(
      chunks.map((asked) =>
        answered(
          api.GET("/v1/items", { params: { query: { id: [...asked] } } }),
        ),
      ),
    );
    readBackOf(
      ids,
      answers.flatMap((answer) => answer.values),
    );
  }

  /**
   * A release that fails is reported rather than thrown: the operation has left
   * the outbox whether or not the bytes went, and failing here would hand back
   * a refusal for a capture the pool took.
   */
  async function release(
    operation: Parameters<typeof outbox.enqueue>[0],
    leaving: OperationId,
  ) {
    const queued = state.get().outbox.filter((held) => held.id !== leaving);
    for (const asset of releasedBy(operation, queued)) {
      state.update((current) => withBlob(current, asset, undefined));
      await store.removeBlob(asset).catch(report);
    }
  }

  const outbox = createOutbox({
    state,
    store,
    reread,
    rereadAll,
    released: release,
    report,
    send: async (operation) => {
      const landed = await sendOperation(
        { api, bytes: (asset) => store.readBlob(asset) },
        operation,
      );
      classified ||= classifies(operation);
      sent = true;
      return landed;
    },
    now,
    mint: uuidv7,
  });

  /**
   * A drain's own requests are evidence of reach, so an operation that sends
   * two and fails on the second reports the pool as back and then gone again.
   * A return inside a drain therefore rides it rather than starting another,
   * which would send the pair again at once and go on doing so.
   */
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
      if (sent) {
        sent = false;
        await counts.load().catch(() => undefined);
      }
      if (!classified) return;

      classified = false;
      await tags.load().catch(() => undefined);
    } finally {
      refreshing -= 1;
    }
  }

  /**
   * Queued rather than concurrent, so awaiting a drain means every mutation
   * made before it has been attempted — including the drain a mutation starts
   * on its own and nobody holds.
   */
  let draining: Promise<void> = ready;

  function drain(): Promise<void> {
    // One asked for after the close, as the opening drain can be, would lease
    // what the store holds from under the next client over it.
    if (closing.signal.aborted) return draining;
    draining = draining.then(drainAndRefresh, drainAndRefresh);
    return draining;
  }

  // An operation another process is sending is left alone until its lease
  // lapses, and nothing else would drain again at that moment.
  let lapsing: ReturnType<typeof setTimeout> | undefined;

  function drainWhenLapsed(until: string): void {
    clearTimeout(lapsing);
    if (closing.signal.aborted) return;
    lapsing = setTimeout(
      () => {
        lapsing = undefined;
        void drain();
      },
      Math.max(0, Date.parse(until) - Date.parse(now())),
    );
  }

  async function mutate(
    operation: Parameters<typeof outbox.enqueue>[0],
  ): Promise<OperationId | undefined> {
    await ready;
    const id = await outbox.enqueue(operation);
    void drain();
    return id;
  }

  // A return, not an answer: the mark carries when it was last answered and so
  // says something on every request, and only a flip back to reachable is one.
  // skip(1) then drops where reachability starts, which is not a return either.
  // The surfaces are read after the drain rather than beside it, so the page the
  // pool answers already holds what was waiting to be sent.
  const onReturn = reach.changes
    .pipe(
      map((mark) => mark.yes),
      distinctUntilChanged(),
      skip(1),
      filter(Boolean),
    )
    .subscribe(() => {
      // The surfaces are read whichever drain this is: a read cannot start a
      // drain, so nothing here can loop.
      void (refreshing === 0 ? drain() : draining)
        .then(() => readAfterReturn(state, api))
        .catch(report);
    });

  // Work made in a previous session reaches the pool without anyone asking —
  // but not before the pool has said which pool it is.
  void after(() => reach.ask())
    .catch(() => undefined)
    .then(() => drain());

  return {
    reachable: reach.changes,
    probe: () => reach.ask(),

    session: sessions.changes,
    askSession: () => sessions.ask(),
    login: (name, password) => sessions.login(name, password),
    logout: () => sessions.logout(),

    tokens: createTokens({ api }),
    accounts: createAccounts({ api }),

    feed: derived(
      combineLatest([state.changes, answering]),
      ([current, yes]) => listOf(current, "feed", yes),
      sameList,
    ),
    queue: derived(
      combineLatest([state.changes, answering]),
      ([current, yes]) => listOf(current, "queue", yes),
      sameList,
    ),
    outbox: derived(state.changes, (current) => current.outbox),
    undrained: derived(
      state.changes,
      (current) => undrained(current.outbox),
      sameIds,
    ),
    waiting: derived(
      state.changes,
      (current) => waiting(current.outbox).length,
    ),
    batches: derived(state.changes, (current) => current.batches),

    loadFeed: (order, by) =>
      after(() => loadMore(state, api, "feed", order, by)),
    loadQueue: (order) => after(() => loadMore(state, api, "queue", order)),
    enter: (surface, order, filter, by, fromStart) =>
      after(() => enter(state, api, surface, order, filter, by, fromStart)),

    item: (id) =>
      after(async () => {
        try {
          const item = await fetched(id);
          // The pool's copy is what was asked for, even where the cache keeps
          // its own over it.
          readBackOf([id], item === undefined ? [] : [item]);
          return { fromCache: false, ...(item === undefined ? {} : { item }) };
        } catch (error) {
          // The cached copy is kept rather than dropped: nothing the pool
          // refused to answer says anything about what the client holds.
          const held = state.get().items.get(id);
          return {
            fromCache: held !== undefined,
            ...(held === undefined ? {} : { item: held }),
            failure: {
              said: saidBy(error),
              refused: !(error instanceof Unreachable),
            },
          };
        }
      }),

    held: (id) => derived(state.changes, (current) => current.items.get(id)),

    hold: (ids) =>
      after(async () => {
        const wanted = [...new Set(ids)].filter(
          (id) => !state.get().items.has(id),
        );
        const found = new Set<ItemId>();
        for (let from = 0; from < wanted.length; from += MOST_IDS) {
          const { values } = await answered(
            api.GET("/v1/items", {
              params: { query: { id: wanted.slice(from, from + MOST_IDS) } },
            }),
          );
          for (const item of values) found.add(item.id);
          // One held since it was asked for is newer than this answer.
          state.update((current) => ({
            ...current,
            items: cached(
              current,
              values.filter((item) => !current.items.has(item.id)),
            ),
          }));
        }
        return wanted.filter((id) => !found.has(id));
      }),

    async capture(input) {
      const id = uuidv7();
      const envelope = envelopeFor(input, id, now(), utcOffsetNow());

      await mutate({ kind: "capture", envelope });
      return optimisticItem(envelope);
    },

    archive: (item, reason) =>
      mutate({
        kind: "archive",
        item,
        ...(reason === undefined ? {} : { reason }),
      }).then(() => {}),

    unarchive: (item) => mutate({ kind: "unarchive", item }).then(() => {}),

    tag: (item, tag, supplied) =>
      mutate({
        kind: "tag",
        item,
        tag,
        ...(supplied === undefined ? {} : { arguments: supplied }),
      }),
    untag: (item, tag) => mutate({ kind: "untag", item, tag }).then(() => {}),
    recall: (item, tag) =>
      after(() =>
        outbox.recall(
          item,
          (operation) => operation.kind === "tag" && operation.tag === tag,
        ),
      ),

    async batch(items, action) {
      // Refused here rather than by the pool: queued, a batch over the limit
      // would be applied, sent, refused whole and taken back.
      if (new Set(items).size > MAX_BATCH) {
        throw new Refused(
          "limit-too-large",
          `a batch names at most ${String(MAX_BATCH)} notes`,
        );
      }
      const batch = uuidv7();
      await mutate({ kind: "batch", batch, items: [...items], action });
      return batch;
    },

    edit: (item, payload, source, tags = [], supplied = {}) =>
      mutate({
        kind: "edit",
        item,
        // Minted here and carried on the operation, so every retry of this edit
        // claims the same identity and the pool answers one revision.
        envelope: { source, sourceItemId: uuidv7(), payload },
        ...(tags.length === 0 ? {} : { tags }),
        ...(Object.keys(supplied).length === 0 ? {} : { arguments: supplied }),
      }).then(() => {}),

    /** What an edit starts from: the payload as it stands, with new words in it. */
    saying: (item, said) => saidAs(item.payload, said),
    attached: (payload, assets) => attached(payload, assets),
    attachments: (item) => attachmentsIn(item, state.get().blobs, bytesOf),

    // A fresh id per call, not per file: nothing here replays an attachment, so
    // two calls over one file are two assets, as two uploads have always been.
    attach: (file) =>
      after(async () => {
        const refusal = refused(file);
        if (refusal !== undefined) throw refusal;

        const asset = uuidv7();
        // Copied rather than referenced: a picker's `File` points at a file on
        // disk, which a capture that has not drained may outlive by days.
        await store.writeBlob(asset, await copied(file));

        const url = await store.blobUrl(asset);
        state.update((current) =>
          withBlob(current, asset, {
            mime: file.type,
            filename: file.name,
            bytes: file.size,
            ...(url === undefined ? {} : { url }),
          }),
        );

        return asset;
      }),

    refuses: (file) => refused(file),

    detach: (asset) =>
      after(async () => {
        const named = state
          .get()
          .outbox.some((held) => namedBy(held.operation).includes(asset));
        if (named) return;

        state.update((current) => withBlob(current, asset, undefined));
        await store.removeBlob(asset);
      }),

    assetContent: (asset) => bytesOf(asset),

    says: (item) => saidIn(item.payload),

    sources: createSources(api),
    storage: createStorage(api),

    routing: createRouting({
      api,
      processed: (item, record) =>
        after(() => {
          state.update((current) => processed(current, item, record));
          counts.stale();
        }),
      holding: (item, records) =>
        after(() => {
          state.update((current) => holding(current, item, records));
          counts.stale();
        }),
      rerouted: (item) =>
        after(async () => {
          await reread(item).catch(() => undefined);
          counts.stale();
        }),
      landed: (items) =>
        after(() => {
          state.update((current) =>
            outbox.drawnOver(
              items.reduce(settle, current),
              items.map((item) => item.id),
            ),
          );
          counts.stale();
        }),
      reread: async (item) => {
        const held = await fetched(item).catch(() => null);
        if (held === null) return;
        await after(() => {
          readBackOf([item], held === undefined ? [] : [held]);
        });
      },
    }),

    destinations: createDestinations({
      api,
      all: derived(state.changes, (current) => current.destinations),
      held: () => state.get().destinations,
      cached: (destinations) =>
        after(() => state.update((current) => ({ ...current, destinations }))),
      settled: (id, held) =>
        after(() =>
          state.update((current) => settledDestination(current, id, held)),
        ),
    }),

    templates: createTemplates({
      api,
      all: derived(state.changes, (current) => current.templates),
      held: () => state.get().templates,
      cached: (templates) =>
        after(() => state.update((current) => ({ ...current, templates }))),
      settled: (id, held) =>
        after(() =>
          state.update((current) => settledTemplate(current, id, held)),
        ),
    }),

    settings: createPoolSettings({
      api,
      all: derived(state.changes, (current) => current.poolSettings),
      held: () => state.get().poolSettings,
      cached: (poolSettings) =>
        after(() => state.update((current) => ({ ...current, poolSettings }))),
    }),

    unfurl: createUnfurl({
      api,
      setting: () =>
        state.get().poolSettings?.find((each) => each.name === "unfurl")?.value,
    }),

    tags,

    counts: {
      queue: counts.queue,
      capturedToday: counts.capturedToday,
      load: counts.load,
    },

    actions,

    drain,
    dismiss: (operation) => after(() => outbox.dismiss(operation)),
    drained: (operation) =>
      after(
        () =>
          new Promise<void>((done) => {
            const gone = (current: ClientState) =>
              !current.outbox.some(
                (entry) => entry.id === operation && entry.state !== "refused",
              );
            if (gone(state.get())) {
              done();
              return;
            }
            const watching = state.changes.subscribe((current) => {
              if (!gone(current)) return;
              done();
              queueMicrotask(() => watching.unsubscribe());
            });
          }),
      ),
    watched: (yes) => {
      reach.watched(yes);
      actions.watched(yes);
    },

    close() {
      closing.abort();
      clearTimeout(lapsing);
      reach.stop();
      actions.stop();
      onReturn.unsubscribe();
      onReach.unsubscribe();
      onSession.unsubscribe();
      return draining
        .catch(() => undefined)
        .then(() => outbox.clearLanded())
        .then(() => persisting?.stop());
    },
  };
}
