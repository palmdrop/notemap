import { beforeEach, describe, expect, it } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { Refused } from "../errors";
import type { ClientStore } from "#ports/store";
import { aPool, file } from "#testing/assets";
import { clientsOver } from "#testing/client";
import { until } from "#testing/observing";
import { routeOf, stoppedClock } from "#testing/pool";
import { json, type Handler } from "#testing/transport";
import type { Client } from "../types";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

const clientWith = (store: ClientStore, handler: Handler) =>
  clientOver(handler, { store });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("a file larger than the pool takes", () => {
  /** A pool that takes uploads of at most `max` bytes, and asks for no credentials. */
  function aLimitedPool(max: number) {
    const pool = aPool();
    const handler: Handler = (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/session") {
        return json(200, { authenticated: false, requiresCredentials: false });
      }
      if (route === "GET /v1/assets/limits") {
        return json(200, { maxUpload: max });
      }
      return pool.handler(request);
    };
    return { ...pool, handler };
  }

  async function limitKnown(transport: { readonly sent: readonly Request[] }) {
    await until(() =>
      transport.sent.some(
        (request) => routeOf(request) === "GET /v1/assets/limits",
      ),
    );
    await new Promise((settle) => setTimeout(settle, 0));
  }

  it("is refused at attach, in the pool's own words, and nothing is held", async () => {
    const store = createMemoryStore();
    const written: string[] = [];
    const watched: ClientStore = {
      ...store,
      writeBlob: (asset, blob) => {
        written.push(asset);
        return store.writeBlob(asset, blob);
      },
    };
    const pool = aLimitedPool(2);
    const { client, transport } = clientWith(watched, pool.handler);
    await client.askSession();
    await limitKnown(transport);

    const attaching = client.attach(file());

    expect(client.refuses(file())).toMatchObject({ code: "asset-too-large" });
    await expect(attaching).rejects.toBeInstanceOf(Refused);
    await expect(attaching).rejects.toMatchObject({ code: "asset-too-large" });
    expect(written).toEqual([]);
  });

  it("is attached where it fits", async () => {
    const pool = aLimitedPool(3);
    const { client, transport } = clientWith(createMemoryStore(), pool.handler);
    await client.askSession();
    await limitKnown(transport);

    expect(client.refuses(file())).toBeUndefined();
    await expect(client.attach(file())).resolves.toEqual(expect.any(String));
  });

  it("is attached while nobody has said what the limit is, and left to the drain", async () => {
    const pool = aLimitedPool(2);
    const { client, transport } = clientWith(createMemoryStore(), pool.handler);

    await expect(client.attach(file())).resolves.toEqual(expect.any(String));
    expect(
      transport.sent.some(
        (request) => routeOf(request) === "GET /v1/assets/limits",
      ),
    ).toBe(false);
  });
});

describe("the pool's upload limit, as the client holds it", () => {
  const tooBig = () => new File([new Uint8Array(3)], "big.bin");

  /** A pool that asks for credentials, signed in or not, taking at most `max` bytes. */
  function aGuardedPool(state: { signedIn: boolean; max: number }) {
    const pool = aPool();
    const handler: Handler = (request) => {
      const route = routeOf(request);
      if (route === "GET /v1/session") {
        return json(200, {
          authenticated: state.signedIn,
          requiresCredentials: true,
        });
      }
      if (route === "DELETE /v1/session") {
        state.signedIn = false;
        return json(200, {});
      }
      if (route === "GET /v1/assets/limits") {
        return state.signedIn
          ? json(200, { maxUpload: state.max })
          : json(401, { error: { code: "unauthenticated" } });
      }
      return pool.handler(request);
    };
    return handler;
  }

  const askedForLimits = (transport: { readonly sent: readonly Request[] }) =>
    transport.sent.filter(
      (request) => routeOf(request) === "GET /v1/assets/limits",
    ).length;

  async function known(client: Client) {
    await until(() => client.refuses(tooBig()) !== undefined);
    expect(client.refuses(tooBig())).toBeDefined();
  }

  it("is not asked while the pool wants credentials nobody has given", async () => {
    const state = { signedIn: false, max: 2 };
    const { client, transport } = clientWith(
      createMemoryStore(),
      aGuardedPool(state),
    );

    await client.askSession();
    await client.probe();

    expect(askedForLimits(transport)).toBe(0);
    expect(client.refuses(tooBig())).toBeUndefined();
  });

  it("is forgotten on signing out", async () => {
    const state = { signedIn: true, max: 2 };
    const { client } = clientWith(createMemoryStore(), aGuardedPool(state));
    await client.askSession();
    await known(client);

    await client.logout();

    expect(client.refuses(tooBig())).toBeUndefined();
  });

  it("is forgotten when the session lapses", async () => {
    const state = { signedIn: true, max: 2 };
    const { client, transport } = clientWith(
      createMemoryStore(),
      aGuardedPool(state),
    );
    await client.askSession();
    await known(client);

    transport.health = () => json(401, { error: { code: "unauthenticated" } });
    await client.probe();

    expect(client.refuses(tooBig())).toBeUndefined();
  });

  it("is asked again of a pool that is not the one it was read from", async () => {
    const state = { signedIn: true, max: 2 };
    const { client, transport } = clientWith(
      createMemoryStore(),
      aGuardedPool(state),
    );
    await client.askSession();
    await known(client);

    state.max = 10;
    transport.pool = "a-pool-built-since";
    await client.probe();

    await until(() => client.refuses(tooBig()) === undefined);
    expect(client.refuses(tooBig())).toBeUndefined();
    expect(askedForLimits(transport)).toBe(2);
  });
});
