import type { PoolConfig } from "#types/api/config";
import type { Pool } from "#types/api/pool";
import type { PoolPorts } from "#types/api/ports";

import { assetsApi } from "./assets";
import { destinationsApi } from "./destinations";
import { templatesApi } from "./templates";
import { capture } from "./items/capture";
import { itemsApi } from "./items";
import * as maintenance from "./maintenance";
import * as mirror from "./mirror";
import { observed } from "./observe";
import { routingApi } from "./routing";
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

    templates: templatesApi(config, ports),

    settings: {
      list: () => settings.list(config, ports),
      change: (name, value) => settings.change(config, ports, name, value),
    },

    routing: routingApi(config, ports),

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
