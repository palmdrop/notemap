import {
  createClient,
  createFetchTransport,
  createMemoryStore,
  type Client,
} from "@notemap/client";
import { createFilesystemStore } from "@notemap/client/filesystem";

import type { Config } from "./config";

const transportFor = (config: Config) =>
  createFetchTransport(
    config.url ?? "",
    config.token === undefined ? {} : { token: config.token },
  );

/**
 * A client over the store, built for one piece of work and closed when it
 * ends. With no `url` it can still hold a capture: what it starts sending goes
 * nowhere, and is written back for a drain that is configured.
 */
export function opened(
  config: Config,
  directory: string,
  report: (error: unknown) => void,
): Client {
  return createClient({
    transport: transportFor(config),
    store: createFilesystemStore(directory, { onError: report }),
    onError: report,
  });
}

export function asking(
  config: Config,
  report: (error: unknown) => void,
): Client {
  return createClient({
    transport: transportFor(config),
    store: createMemoryStore(),
    onError: report,
  });
}
