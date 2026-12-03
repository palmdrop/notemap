import {
  createClient,
  createFetchTransport,
  type Client,
} from "@notemap/client";
import { createFilesystemStore } from "@notemap/client/filesystem";

import type { Config } from "./config";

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
    transport: createFetchTransport(
      config.url ?? "",
      config.token === undefined ? {} : { token: config.token },
    ),
    store: createFilesystemStore(directory, { onError: report }),
    onError: report,
  });
}
