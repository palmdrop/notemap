import {
  createClient,
  createMemoryStore,
  type ClientStore,
} from "@notemap/client";
import {
  anItem,
  json,
  mockTransport,
  routeOf,
  type MockTransport,
} from "@notemap/client/testing";

import type { Config } from "#config/config";
import type { Running } from "#system/run";

import type { Context } from "./context";

export const UPLOAD = "PUT /v1/assets/";
export const CAPTURE = "POST /v1/captures";

/** A pool that takes every upload and every capture. */
export function taking(): MockTransport {
  return mockTransport((request) => {
    const route = routeOf(request);
    if (route.startsWith(UPLOAD))
      return json(201, { id: route.slice(UPLOAD.length) });
    if (route === CAPTURE)
      return json(201, { kind: "captured", item: anItem("item") });
    return json(200, { values: [] });
  });
}

export type StandIn = {
  readonly context: Context;
  readonly out: string[];
  readonly err: string[];
  readonly store: ClientStore;
  /** The configs clients were opened with, in order. */
  readonly opened: Config[];
};

/** A context over a memory store and a mock pool, saying what it was told. */
export function standIn(
  transport: MockTransport = taking(),
  over: Partial<Context> = {},
): StandIn {
  const out: string[] = [];
  const err: string[] = [];
  const opened: Config[] = [];
  const store = createMemoryStore();
  const run: Running = () => Promise.reject(new Error("nothing is run here"));

  return {
    out,
    err,
    store,
    opened,
    context: {
      io: { out: (line) => out.push(line), err: (line) => err.push(line) },
      place: { env: {}, home: "/home/someone", platform: "linux" },
      config: () => Promise.resolve({ url: "https://pool.example" }),
      picker: () => Promise.resolve("dialog"),
      open: (config) => {
        opened.push(config);
        return createClient({ transport, store });
      },
      ask: () => createClient({ transport, store: createMemoryStore() }),
      store: () => store,
      stdin: { isTerminal: true, read: () => Promise.resolve("") },
      run,
      clipboard: () => Promise.resolve(undefined),
      clipboardText: () => Promise.resolve(undefined),
      edit: () => Promise.reject(new Error("nothing is edited here")),
      ...over,
    },
  };
}
