import type { PoolConfig } from "#types/api/config";
import type { Pool } from "#types/api/pool";
import type { PoolPorts } from "#types/api/ports";

import { assetsApi } from "./assets";
import { destinationsApi } from "./destinations";
import * as templates from "./templates";
import { capture } from "./items/capture";
import { itemsApi } from "./items";
import * as maintenance from "./maintenance";
import * as mirror from "./mirror";
import { observed } from "./observe";
import * as routing from "./routing";
import * as settings from "./settings";
import * as storage from "./storage";
import * as work from "./work";
import { actionsApi, sourcesApi, tagsApi, viewsApi } from "./views";

export function createPool(config: PoolConfig, wired: PoolPorts): Pool {
  const ports = observed(wired);
  const { store } = ports;

  return {
    identity: () => store.identity(),

    capture: (envelope, signal) => capture(config, ports, envelope, signal),

    items: itemsApi(config, ports),

    views: viewsApi(ports),
    tags: tagsApi(ports),
    sources: sourcesApi(ports),

    destinations: destinationsApi(ports),

    templates: {
      list: (by) => templates.list(ports, by),
      get: (id) => templates.read(ports, id),
      create: (draft) => templates.create(ports, draft),
      edit: (id, changes) => templates.edit(ports, id, changes),
      delete: (id) => templates.remove(ports, id),
      report: (id, signal) => templates.report(ports, id, signal),
      resolve: (item, id) => templates.resolve(config, ports, item, id),
      resolveWith: (item, id, supplied) =>
        templates.resolveWith(config, ports, item, id, supplied),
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
      markProcessed: (item, mark) => routing.markProcessed(ports, item, mark),
      amendMark: (record, mark) => routing.amendMark(ports, record, mark),
      recordsFor: (item) => routing.recordsFor(ports, item),
      markWords: (by) => routing.markWords(ports, by),
      openOutput: (record, signal) => routing.openOutput(ports, record, signal),
    },

    assets: assetsApi(ports),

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

    actions: actionsApi(ports),

    storage: {
      recorded: () => storage.recorded(ports),
      measure: (signal) => storage.measure(config, ports, signal),
    },

    maintenance: {
      sweepUnreferencedAssets: () =>
        maintenance.sweepUnreferencedAssets(config, ports),
      reclaimUnnamedBlobs: (signal) =>
        maintenance.reclaimUnnamedBlobs(config, ports, signal),
    },

    close: () => store.close(),
  };
}
