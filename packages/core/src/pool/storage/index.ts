import { measure, recorded } from "./storage";
import type { PoolConfig } from "#types/api/config";
import type { PoolPorts } from "#types/api/ports";
import type { MeasuredStorage, RecordedStorage } from "#types/domain/storage";

/**
 * How much the pool has taken, split by what the answer costs: `recorded` is
 * two reads, `measure` is a walk of every blob and every mirror file. Neither
 * deletes anything, and neither remembers an answer — whether to hold one, and
 * how to say when it was taken, is the host's.
 */
export interface StorageApi {
  recorded(): Promise<RecordedStorage>;
  /**
   * Walks. Throws where the signal fires rather than answering what it had
   * reached by then, since a measurement is read as the whole of something.
   */
  measure(signal?: AbortSignal): Promise<MeasuredStorage>;
}

export function storageApi(config: PoolConfig, ports: PoolPorts): StorageApi {
  return {
    recorded: () => recorded(ports),
    measure: (signal) => measure(config, ports, signal),
  };
}
