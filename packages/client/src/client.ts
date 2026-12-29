import { distinctUntilChanged, filter, map, skip } from "rxjs";
import { v7 as uuidv7 } from "uuid";

import { createActions } from "./actions/actions";
import { applying } from "./actions/applied";
import { createCounts } from "./counts/counts";
import { createApi } from "#api/http";
import { createAttaching } from "#assets/attaching";
import { createLimits } from "#assets/limits";
import { reclaim } from "#assets/reclaim";
import { envelopeFor, optimisticItem } from "#capture/envelope";
import { attached } from "#capture/attachments";
import { saidAs, saidIn } from "#capture/says";
import { derived } from "./observable/observable";
import { createDestinations } from "./destinations/destinations";
import { createPoolSettings } from "./settings/settings";
import { createUnfurl } from "./unfurl/unfurl";
import { createTemplates } from "./templates/templates";
import { createDraining } from "#outbox/draining";
import { createOutbox, LEASE_MS } from "#outbox/outbox";
import { sendOperation } from "#outbox/registry";
import { sameSince, undrainedSince, waiting } from "#outbox/undrained";
import { askingHealth } from "./pool/health";
import { reachability } from "./pool/reachability";
import { reporting } from "./pool/reporting";
import { createRouting } from "./routing/routing";
import { refusedBatch } from "#state/batches";
import { hydrate } from "#state/hydrate";
import { persist, type Persisting } from "#state/persist";
import { retainedState } from "#state/retained";
import {
  forgotten,
  settle,
  settledDestination,
  settledTemplate,
} from "#state/cache";
import { processed, holding } from "#state/summaries";
import { createSessions } from "./session/session";
import { createSources } from "./sources/sources";
import { createStorage } from "./storage/storage";
import { createTags } from "./tags/tags";
import { createAccounts } from "./accounts/accounts";
import { createTokens } from "./tokens/tokens";
import { createItemReads } from "./surfaces/items";
import { listed } from "./surfaces/lists";
import { enter, loadMore, readAfterReturn } from "./surfaces/reads";
import type { Client, ClientConfig } from "./types";

/**
 * Under the outbox's own lease, so an operation cannot still be on the wire
 * when another process is free to take it and send it a second time.
 */
const TIMEOUT_MS = 30_000;

/** Long for `GET /v1/health`, and short for a person looking at a shell that says nothing. */
const PROBE_TIMEOUT_MS = 3_000;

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
  const state = retainedState();
  const reach = reachability((quick) => health(quick), now);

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

  const limits = createLimits({ api, session: () => sessions.get() });
  const health = askingHealth({ api, state, limits, report, probeTimeout });
  const reads = createItemReads({ api, state, after });
  const counts = createCounts({ api, now: () => new Date(now()) });

  const tags = createTags({
    api,
    inUse: derived(state.changes, (current) => current.tags),
    cached: (held) =>
      after(() => state.update((current) => ({ ...current, tags: held }))),
  });

  const actions = createActions({
    api,
    report,
    applied: applying({
      api,
      state,
      sendingHere: () => outbox.sendingHere(),
      rereadAll: (ids) => reads.rereadAll(ids),
      stale: () => counts.stale(),
      report,
    }),
  });

  const attaching = createAttaching({
    state,
    store,
    transport,
    limits,
    report,
    mint: uuidv7,
  });

  const outbox = createOutbox({
    state,
    store,
    reread: (id) => reads.reread(id),
    rereadAll: (ids) => reads.rereadAll(ids),
    released: (operation, leaving) => attaching.release(operation, leaving),
    report,
    send: async (operation) => {
      const landed = await sendOperation(
        { api, bytes: (asset) => store.readBlob(asset) },
        operation,
      );
      draining.sent(operation);
      return landed;
    },
    now,
    mint: uuidv7,
  });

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

  const draining = createDraining({
    outbox,
    state,
    ready,
    closing: closing.signal,
    now,
    counts,
    tags,
  });
  const { mutate } = draining;

  const onSession = sessions.changes
    .pipe(
      map(
        (session) => session.known && (session.signedIn || !session.required),
      ),
      distinctUntilChanged(),
    )
    .subscribe((answerable) => {
      if (!answerable) {
        limits.forget();
        return;
      }
      void limits.ask();
      // Signing in moves nothing reach notices, the daemon having answered all
      // along, so what waited at the shut door is sent from here.
      void draining.drain();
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
      void draining
        .ridden()
        .then(() => readAfterReturn(state, api))
        .catch(report);
    });

  // Work made in a previous session reaches the pool without anyone asking —
  // but not before the pool has said which pool it is.
  void after(() => reach.ask())
    .catch(() => undefined)
    .then(() => draining.drain());

  return {
    reachable: reach.changes,
    probe: () => reach.ask(),

    session: sessions.changes,
    askSession: () => sessions.ask(),
    login: (name, password) => sessions.login(name, password),
    logout: () => sessions.logout(),

    tokens: createTokens({ api }),
    accounts: createAccounts({ api }),

    feed: listed(state.changes, answering, "feed"),
    queue: listed(state.changes, answering, "queue"),
    outbox: derived(state.changes, (current) => current.outbox),
    undrained: derived(
      state.changes,
      (current) => undrainedSince(current.outbox),
      sameSince,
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

    item: (id) => reads.item(id),

    held: (id) => derived(state.changes, (current) => current.items.get(id)),

    hold: (ids) => reads.hold(ids),

    async capture(input) {
      const id = uuidv7();
      const envelope = envelopeFor(input, id, now(), utcOffsetNow());

      const operation = await mutate({ kind: "capture", envelope });
      if (operation === undefined) throw new Error("the capture was not held");
      return { item: optimisticItem(envelope), operation };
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
      const refusal = refusedBatch(items);
      if (refusal !== undefined) throw refusal;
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
    attachments: (item) => attaching.attachments(item),
    attach: (file) => after(() => attaching.attach(file)),
    refuses: (file) => limits.refused(file),
    detach: (asset) => after(() => attaching.detach(asset)),
    assetContent: (asset) => attaching.bytesOf(asset),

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
          await reads.reread(item).catch(() => undefined);
          counts.stale();
        }),
      landed: (items) =>
        after(() => {
          state.update((current) =>
            outbox.drawnOver(
              settle(current, items),
              items.map((item) => item.id),
            ),
          );
          counts.stale();
        }),
      reread: (item) => reads.rereadAnswered(item),
    }),

    destinations: createDestinations({
      api,
      all: derived(state.changes, (current) => current.destinations),
      held: () => state.get().destinations,
      cached: (destinations) =>
        after(() => state.update((current) => ({ ...current, destinations }))),
      allKinds: derived(state.changes, (current) => current.destinationKinds),
      cachedKinds: (destinationKinds) =>
        after(() =>
          state.update((current) => ({ ...current, destinationKinds })),
        ),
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

    drain: () => draining.drain(),
    dismiss: (operation) => after(() => outbox.dismiss(operation)),
    drained: (operation) => draining.drained(operation),
    watched: (yes) => {
      reach.watched(yes);
      actions.watched(yes);
      if (yes) counts.watched();
    },

    close() {
      closing.abort();
      reach.stop();
      actions.stop();
      counts.stop();
      onReturn.unsubscribe();
      onReach.unsubscribe();
      onSession.unsubscribe();
      return draining
        .stop()
        .then(() => outbox.clearLanded())
        .then(() => persisting?.stop());
    },
  };
}
