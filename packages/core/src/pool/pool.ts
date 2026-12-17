import type { PoolConfig } from "#types/api/config";
import type { Pool } from "#types/api/pool";
import type { PoolPorts } from "#types/api/ports";
import type { OrderedPage, PageRequest, ReadOrder } from "#types/result";

import * as archive from "./archive";
import * as assets from "./assets";
import { runBatch, stepsOver } from "./batch";
import * as destinations from "./destinations";
import * as templates from "./templates";
import { capture } from "./capture";
import { edit } from "./edit";
import * as maintenance from "./maintenance";
import * as mirror from "./mirror";
import { observed } from "./observe";
import * as routing from "./routing";
import * as settings from "./settings";
import * as storage from "./storage";
import { ranking } from "./ranking";
import * as tags from "./tags";
import * as work from "./work";

/**
 * The methods whose slice is not built yet. Named rather than silently absent,
 * so a host wiring a pool gets the method it asked for or a message saying
 * which one it was.
 */
function notImplemented(method: string): () => never {
  return () => {
    throw new Error(`core: ${method} is not implemented yet`);
  };
}

function ordered<P>(page: PageRequest<P>, fallback: ReadOrder): OrderedPage<P> {
  return { ...page, order: page.order ?? fallback };
}

export function createPool(config: PoolConfig, wired: PoolPorts): Pool {
  const ports = observed(wired);
  const { store } = ports;

  return {
    identity: () => store.identity(),

    capture: (envelope, signal) => capture(config, ports, envelope, signal),

    items: {
      get: (id) => store.item(id),
      many: (ids) => store.items(ids),
      edit: (id, envelope, by) => edit(config, ports, id, envelope, by),
      tag: (id, name, by, options) =>
        tags.tag(config, ports, id, name, by, options),
      untag: (id, name, by, batch) => tags.untag(ports, id, name, by, batch),
      archive: (id, reason, batch) => archive.archive(ports, id, reason, batch),
      unarchive: (id, batch) => archive.unarchive(ports, id, batch),
      batch: (batch, items, action) =>
        runBatch(stepsOver(config, ports), batch, items, action),
      purge: notImplemented("items.purge"),
    },

    views: {
      feed: (page, filter) =>
        store.feed(
          { ...ordered(page, "newest-first"), by: page.by ?? "capture" },
          filter,
        ),
      queue: (page, filter) =>
        store.queue(ordered(page, "oldest-first"), filter),
      archived: (page, filter) =>
        store.archived(ordered(page, "oldest-first"), filter),
      counts: (since) => store.counts(since),
    },

    tags: { inUse: (by) => store.tagsInUse(ranking(ports, by)) },

    sources: { inUse: () => store.sourcesInUse() },

    suggestions: {
      pendingFor: notImplemented("suggestions.pendingFor"),
      accept: notImplemented("suggestions.accept"),
      reject: notImplemented("suggestions.reject"),
    },

    enrichment: {
      statusOf: notImplemented("enrichment.statusOf"),
      request: notImplemented("enrichment.request"),
      artifactsFor: notImplemented("enrichment.artifactsFor"),
      correct: notImplemented("enrichment.correct"),
    },

    destinations: {
      list: (by) => destinations.list(ports, by),
      describe: (id, signal) => destinations.describe(ports, id, signal),
      candidates: (id, request, signal) =>
        destinations.candidates(ports, id, request, signal),
      naming: (id, request, signal) =>
        destinations.naming(ports, id, request, signal),
      probe: (id, signal) => destinations.probe(ports, id, signal),
      remembered: (id, request, by) =>
        destinations.remembered(ports, id, request, by),
      kinds: () => ports.destinations.kinds(),
      create: (draft) => destinations.create(ports, draft),
      edit: (id, changes) => destinations.edit(ports, id, changes),
      retire: (id) => destinations.retire(ports, id),
      unretire: (id) => destinations.unretire(ports, id),
      delete: (id) => destinations.remove(ports, id),
    },

    templates: {
      list: (by) => templates.list(ports, by),
      get: (id) => templates.read(ports, id),
      create: (draft) => templates.create(ports, draft),
      edit: (id, changes) => templates.edit(ports, id, changes),
      delete: (id) => templates.remove(ports, id),
      report: (id, signal) => templates.report(ports, id, signal),
      resolve: (item, id, supplied) =>
        templates.resolve(config, ports, item, id, supplied),
      route: (item, id, options) =>
        templates.routeFrom(config, ports, item, id, options),
    },

    settings: {
      list: () => settings.list(config, ports),
      change: (name, value) => settings.change(config, ports, name, value),
    },

    routing: {
      route: (item, delivery, signal) =>
        routing.route(config, ports, item, delivery, signal),
      deliveryFor: (record, attempt) =>
        routing.deliveryFor(ports, record, attempt),
      preview: (item, delivery, signal) =>
        routing.preview(config, ports, item, delivery, signal),
      cancelDelivery: (record) => routing.cancelDelivery(ports, record),
      withdraw: (record) => routing.withdraw(ports, record),
      locate: (record, signal) => routing.locate(ports, record, signal),
      reinstate: (record) => routing.reinstate(ports, record),
      markProcessed: (item, note) => routing.markProcessed(ports, item, note),
      recordsFor: (item) => routing.recordsFor(ports, item),
      openOutput: (record, signal) => routing.openOutput(ports, record, signal),
    },

    assets: {
      store: (id, bytes, meta) => assets.store(ports, id, bytes, meta),
      get: (id) => assets.get(ports, id),
      open: (id, signal) => assets.open(ports, id, signal),
      verify: (id) => assets.verify(ports, id),
    },

    work: {
      claim: (request) => work.claim(ports, request),
      complete: (lease, outcome) =>
        work.complete(config, ports, lease, outcome),
      extend: (lease, by) => work.extend(ports, lease, by),
      release: (lease) => work.release(ports, lease),
      abandoned: (page) => work.abandoned(ports, page),
      dueIn: (kinds, since) => work.dueIn(ports, kinds, since),
    },

    mirror: { recordFor: (subject) => mirror.recordFor(ports, subject) },

    actions: {
      read: (query, page) =>
        store.actions(query, ordered(page, "newest-first")),
      clear: notImplemented("actions.clear"),
    },

    sync: { changesSince: notImplemented("sync.changesSince") },

    storage: {
      recorded: () => storage.recorded(ports),
      measure: (signal) => storage.measure(config, ports, signal),
    },

    maintenance: {
      verifyMirror: notImplemented("maintenance.verifyMirror"),
      repairMirror: notImplemented("maintenance.repairMirror"),
      sweepUnreferencedAssets: () =>
        maintenance.sweepUnreferencedAssets(config, ports),
      reclaimUnnamedBlobs: (signal) =>
        maintenance.reclaimUnnamedBlobs(config, ports, signal),
    },

    close: () => store.close(),
  };
}
