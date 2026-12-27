import { assetsApi, type AssetsApi } from "./assets";
import { destinationsApi, type DestinationsApi } from "./destinations";
import { itemsApi, type CaptureRefusal, type ItemsApi } from "./items";
import { capture } from "./items/capture";
import { maintenanceApi, type MaintenanceApi } from "./maintenance";
import { mirrorApi, type MirrorApi } from "./mirror";
import { observed } from "./observe";
import { routingApi, type RoutingApi } from "./routing";
import { settingsApi, type PoolSettingsApi } from "./settings";
import { storageApi, type StorageApi } from "./storage";
import { templatesApi, type TemplatesApi } from "./templates";
import {
  actionsApi,
  sourcesApi,
  tagsApi,
  viewsApi,
  type ActionsApi,
  type SourcesApi,
  type TagsApi,
  type ViewsApi,
} from "./views";
import { workApi, type WorkApi } from "./work";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { CaptureEnvelope, CaptureOutcome } from "#types/domain/capture";
import type { PoolIdentity } from "#types/domain/ids";
import type { Result } from "#types/result";

export interface Pool {
  identity(): Promise<PoolIdentity>;

  /**
   * The signal is the caller's: a capture carrying a trigger tag asks the
   * template's destination what it can do, which is the one thing here that
   * reaches beyond this machine and the one thing that can hang.
   */
  capture(
    envelope: CaptureEnvelope,
    signal?: AbortSignal,
  ): Promise<Result<CaptureOutcome, CaptureRefusal>>;

  readonly items: ItemsApi;
  readonly views: ViewsApi;
  readonly tags: TagsApi;
  readonly sources: SourcesApi;
  readonly destinations: DestinationsApi;
  readonly templates: TemplatesApi;
  readonly settings: PoolSettingsApi;
  readonly routing: RoutingApi;
  readonly assets: AssetsApi;
  readonly work: WorkApi;
  readonly mirror: MirrorApi;
  readonly actions: ActionsApi;
  readonly storage: StorageApi;
  readonly maintenance: MaintenanceApi;

  /** Disposes the pool, releasing every port that holds something open. */
  close(): Promise<void>;
}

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

    settings: settingsApi(config, ports),

    routing: routingApi(config, ports),

    assets: assetsApi(ports),

    work: workApi(config, ports),

    mirror: mirrorApi(ports),

    actions: actionsApi(ports),

    storage: storageApi(config, ports),

    maintenance: maintenanceApi(config, ports),

    close: () => store.close(),
  };
}
