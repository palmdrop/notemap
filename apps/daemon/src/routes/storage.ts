import type { Storage } from "../storage";
import type {
  measureStorageRoute,
  reclaimRoute,
  storageRoute,
} from "./shared/routes";
import type { Answer } from "./shared/sending";

export function storageHandler(storage: Storage): Answer<typeof storageRoute> {
  return async (_, { send }) => send(200, await storage.read());
}

export function measureStorageHandler(
  storage: Storage,
): Answer<typeof measureStorageRoute> {
  return async (_, { send }) => send(200, await storage.measure());
}

export function reclaimHandler(storage: Storage): Answer<typeof reclaimRoute> {
  return async (_, { send }) => send(200, await storage.reclaim());
}
