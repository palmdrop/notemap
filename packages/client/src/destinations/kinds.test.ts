import { describe, expect, it } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import type { DestinationKind } from "#api/types";
import { createClient } from "../client";
import { Unreachable } from "../errors";
import type { ClientStore } from "#ports/store";
import { read, until } from "#testing/observing";
import { asked as sentTo, routeOf } from "#testing/pool";
import { json, mockTransport, type MockTransport } from "#testing/transport";

const BOARD: DestinationKind = {
  name: "board",
  label: "a board",
  unit: "card",
  form: "board",
  settingsSchema: { type: "object" },
};

function serving(kinds: readonly DestinationKind[]): MockTransport {
  return mockTransport((request) =>
    routeOf(request) === "GET /v1/destination-kinds"
      ? json(200, { values: kinds })
      : json(200, { values: [] }),
  );
}

function clientOver(transport: MockTransport, store: ClientStore) {
  return createClient({ transport, store });
}

const asked = (transport: MockTransport) => sentTo(transport).map(routeOf);

describe("the destination kinds", () => {
  it("are not yet read before the first load, and cached by it", async () => {
    const client = clientOver(serving([BOARD]), createMemoryStore());

    expect(read(client.destinations.allKinds)).toBeUndefined();
    await client.destinations.load();
    await until(() => read(client.destinations.allKinds) !== undefined);
    expect(read(client.destinations.allKinds)).toEqual([BOARD]);
  });

  it("are asked of the daemon even where they are cached, since a schema follows the accounts", async () => {
    const store = createMemoryStore();
    const before = clientOver(serving([BOARD]), store);
    await before.destinations.kinds();
    await until(async () => (await store.readDestinationKinds()) !== undefined);
    await before.close();

    const another: DestinationKind = {
      ...BOARD,
      settingsSchema: { type: "object", required: ["account"] },
    };
    const client = clientOver(serving([another]), store);
    await until(() => read(client.destinations.allKinds) !== undefined);

    expect(await client.destinations.kinds()).toEqual([another]);
    expect(read(client.destinations.allKinds)).toEqual([another]);
    await client.close();
  });

  it("are refused where the daemon cannot be asked, whatever is cached", async () => {
    const store = createMemoryStore();
    await store.writeDestinationKinds([BOARD]);
    const transport = serving([BOARD]);
    transport.unreachable(true);
    const client = clientOver(transport, store);
    await until(() => read(client.destinations.allKinds) !== undefined);

    await expect(client.destinations.kinds()).rejects.toBeInstanceOf(
      Unreachable,
    );
    expect(read(client.destinations.allKinds)).toEqual([BOARD]);
    await client.close();
  });

  it("are read once for an ask made while a load is reading them", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    const transport = mockTransport(async (request) => {
      if (routeOf(request) !== "GET /v1/destination-kinds") {
        return json(200, { values: [] });
      }
      await held;
      return json(200, { values: [BOARD] });
    });
    const client = clientOver(transport, createMemoryStore());

    await client.destinations.load();
    const answer = client.destinations.kinds();
    release();

    expect(await answer).toEqual([BOARD]);
    expect(asked(transport)).toEqual([
      "GET /v1/destination-kinds",
      "GET /v1/destinations",
    ]);
  });

  it("are kept as last read where reading them again fails, and the destinations still load", async () => {
    const store = createMemoryStore();
    let failing = false;
    const transport = mockTransport((request) => {
      if (routeOf(request) !== "GET /v1/destination-kinds") {
        return json(200, { values: [] });
      }
      return failing
        ? json(500, { error: { code: "internal" } })
        : json(200, { values: [BOARD] });
    });
    const client = clientOver(transport, store);
    await client.destinations.load();
    await until(() => read(client.destinations.allKinds) !== undefined);

    failing = true;
    await expect(client.destinations.load()).resolves.toEqual([]);
    await until(() => sentTo(transport).length === 4);
    expect(read(client.destinations.allKinds)).toEqual([BOARD]);
    await client.close();
  });

  it("survive a restart with the daemon unreachable", async () => {
    const store = createMemoryStore();
    const first = clientOver(serving([BOARD]), store);
    await first.destinations.load();
    await until(async () => (await store.readDestinationKinds()) !== undefined);
    await first.close();

    const unreachable = serving([]);
    unreachable.unreachable(true);
    const second = clientOver(unreachable, store);

    await until(() => read(second.destinations.allKinds) !== undefined);
    expect(read(second.destinations.allKinds)).toEqual([BOARD]);
    await second.close();
  });

  it("are dropped when the pool identity changes", async () => {
    const store = createMemoryStore();
    await store.writePoolIdentity("the-pool-that-was");
    await store.writeDestinationKinds([BOARD]);

    const transport = serving([BOARD]);
    transport.pool = "the-pool-that-is";
    const client = clientOver(transport, store);

    await until(
      async () => (await store.readPoolIdentity()) === "the-pool-that-is",
    );

    expect(read(client.destinations.allKinds)).toBeUndefined();
    expect(await store.readDestinationKinds()).toBeUndefined();
    await client.close();
  });
});
