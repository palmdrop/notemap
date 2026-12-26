import type { Result } from "../result";
import type { CaptureEnvelope, CaptureOutcome } from "../domain/capture";
import type { AssetsApi } from "#pool/assets/index";
import type { DestinationsApi } from "#pool/destinations/index";
import type { MaintenanceApi } from "#pool/maintenance";
import type { MirrorApi } from "#pool/mirror";
import type { RoutingApi } from "#pool/routing/index";
import type { PoolSettingsApi } from "#pool/settings";
import type { StorageApi } from "#pool/storage";
import type { WorkApi } from "#pool/work";
import type { TemplatesApi } from "#pool/templates/index";
import type { CaptureRefusal, ItemsApi } from "#pool/items/index";
import type {
  ActionsApi,
  SourcesApi,
  TagsApi,
  ViewsApi,
} from "#pool/views/index";
import type { PoolIdentity } from "../domain/ids";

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
