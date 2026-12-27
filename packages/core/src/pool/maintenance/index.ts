import { reclaimUnnamedBlobs, sweepUnreferencedAssets } from "./maintenance";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { AssetId } from "#types/domain/ids";
import type { ReclaimOutcome } from "#types/domain/storage";

export interface MaintenanceApi {
  sweepUnreferencedAssets(): Promise<readonly AssetId[]>;
  /** Answers what it took; stopped, what it had taken by then. */
  reclaimUnnamedBlobs(signal?: AbortSignal): Promise<ReclaimOutcome>;
}

export function maintenanceApi(
  config: PoolConfig,
  ports: PoolPorts,
): MaintenanceApi {
  return {
    sweepUnreferencedAssets: () => sweepUnreferencedAssets(config, ports),
    reclaimUnnamedBlobs: (signal) => reclaimUnnamedBlobs(config, ports, signal),
  };
}
