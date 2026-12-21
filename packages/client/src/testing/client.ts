import { afterEach } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { createClient } from "../client";
import type { Item } from "#api/types";
import type { Client, ClientConfig } from "../types";
import { json, mockTransport, type Handler } from "./transport";

/**
 * Clients over a mocked pool, each closed after its test. `defaults` is what
 * every client in the file shares, a clock for one.
 */
export function clientsOver(defaults: Partial<ClientConfig> = {}) {
  const built: Client[] = [];

  afterEach(() => {
    for (const client of built.splice(0)) void client.close();
  });

  const over = (handler: Handler, config: Partial<ClientConfig> = {}) => {
    const transport = mockTransport(handler);
    const store = config.store ?? createMemoryStore();
    const client = createClient({ ...defaults, ...config, transport, store });
    built.push(client);
    return { client, transport, store };
  };

  /** A client built by hand, closed after its test as the others are. */
  const closing = (client: Client): Client => {
    built.push(client);
    return client;
  };

  return Object.assign(over, { closing });
}

/** The pool's answer to a capture. */
export function captured(item: Item, kind = "captured") {
  return json(kind === "captured" ? 201 : 200, { kind, item, matchedOn: "id" });
}
