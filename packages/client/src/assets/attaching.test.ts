import { beforeEach, describe, expect, it } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import { createClient } from "../client";
import type { ClientStore } from "#ports/store";
import { aPicture, aPool, file, unreadable, WEB } from "#testing/assets";
import { clientsOver } from "#testing/client";
import { read, until } from "#testing/observing";
import { anItem, asked, routeOf, stoppedClock } from "#testing/pool";
import { json, mockTransport, refusal, type Handler } from "#testing/transport";

const clock = stoppedClock();

const clientOver = clientsOver({ now: clock.now });

const clientWith = (store: ClientStore, handler: Handler) =>
  clientOver(handler, { store });

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("an asset", () => {
  it("asks the transport where its bytes are, rather than building a URL", () => {
    const transport = mockTransport(() => json(200, {}));
    const client = clientOver.closing(
      createClient({ transport, store: createMemoryStore() }),
    );
    const item = {
      ...anItem("one"),
      payload: {
        type: "note",
        content: {},
        metadata: {},
        assets: [{ slot: "000", asset: "an asset/1" }],
      },
      assets: [
        {
          id: "an asset/1",
          filename: "photo.png",
          mime: "image/png",
          blob: "sha256-abc",
          bytes: 3,
        },
      ],
    };

    expect(client.attachments(item)).toEqual([
      {
        asset: "an asset/1",
        url: transport.assetUrl("an asset/1"),
        filename: "photo.png",
        mime: "image/png",
        bytes: 3,
      },
    ]);
    expect(client.assetContent("an asset/1")).toContain("an%20asset%2F1");
  });

  it("says what each attachment is by its media type, never by the payload's type", () => {
    const { client } = clientOver(() => json(200, {}));
    const attached = (mime: string) => ({
      ...anItem("one"),
      payload: {
        type: "note",
        content: {},
        metadata: {},
        assets: [{ slot: "000", asset: "a1" }],
      },
      assets: [
        {
          id: "a1",
          filename: "interview.opus",
          mime,
          blob: "sha256-abc",
          bytes: 3,
        },
      ],
    });

    expect(client.attachments(attached("image/png"))[0]?.mime).toBe(
      "image/png",
    );
    expect(client.attachments(attached("audio/opus"))[0]?.mime).toBe(
      "audio/opus",
    );
  });

  it("reads what an item says, and nothing where it said nothing", () => {
    const { client } = clientOver(() => json(200, {}));

    expect(client.says(anItem("one"))).toBe("one");
    expect(
      client.says({
        ...anItem("two"),
        payload: { type: "note", content: {}, metadata: {}, assets: [] },
      }),
    ).toBe("");
  });
});

describe("an attachment captured with the pool out of reach", () => {
  it("goes up under the id the capture already named, and before it", async () => {
    const pool = aPool();
    const { client, transport } = clientWith(createMemoryStore(), pool.handler);

    const asset = await client.attach(file());
    const { item } = await client.capture({
      channel: WEB,
      text: "a whiteboard",
      assets: [asset],
    });
    await client.drain();

    expect(asked(transport).map(routeOf)).toEqual([
      `PUT /v1/assets/${asset}`,
      "POST /v1/captures",
    ]);

    const sent = asked(transport)[0]!;
    expect(sent.headers.get("content-type")).toBe("image/png");
    expect(sent.headers.get("content-disposition")).toContain("a%20photo.png");
    expect(new Uint8Array(await sent.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(pool.captures).toEqual([item.id]);
  });

  it("draws its own bytes until it lands, and the pool's after", async () => {
    const store = createMemoryStore();
    const { client, transport } = clientWith(store, aPool().handler);
    transport.unreachable(true);

    const asset = await client.attach(file());
    const { item } = await client.capture({
      channel: WEB,
      text: "",
      assets: [asset],
    });
    await client.drain();

    expect(client.attachments(item)[0]?.url).toMatch(/^blob:/);
    expect(client.assetContent(asset)).toMatch(/^blob:/);
    expect(await store.readBlob(asset)).toBeDefined();

    transport.unreachable(false);
    await client.drain();

    // The pool's own answer, which is what says what the attachment is once
    // the bytes this client held have gone.
    const landed = read(client.held(item.id));
    if (landed === undefined) throw new Error("the item went");
    expect(client.attachments(landed)).toEqual([
      {
        asset,
        url: transport.assetUrl(asset),
        filename: "a photo.png",
        mime: "image/png",
        bytes: 3,
      },
    ]);
    expect(await store.readBlob(asset)).toBeUndefined();
  });

  it("is still drawn from the store after the client is built again", async () => {
    const store = createMemoryStore();
    const pool = aPool();

    const first = clientWith(store, pool.handler);
    first.transport.unreachable(true);
    const asset = await first.client.attach(file());
    await first.client.capture({ channel: WEB, text: "", assets: [asset] });
    await first.client.drain();
    first.client.close();

    const second = clientWith(store, pool.handler);
    second.transport.unreachable(true);
    await until(() => read(second.client.queue).items.length > 0);

    const drawn = read(second.client.queue).items[0]!;
    expect(second.client.attachments(drawn)[0]).toMatchObject({
      url: expect.stringMatching(/^blob:/) as unknown,
      filename: "a photo.png",
      mime: "image/png",
      bytes: 3,
    });

    second.transport.unreachable(false);
    await second.client.drain();

    expect(pool.assets).toEqual([asset]);
    expect(pool.captures).toEqual([drawn.id]);
  });

  it("leaves one asset and one item when the capture fails after the upload", async () => {
    const pool = aPool();
    let lost = true;

    const { client, transport } = clientWith(createMemoryStore(), (request) => {
      if (request.method === "POST" && lost)
        throw new TypeError("fetch failed");
      return pool.handler(request);
    });

    const asset = await client.attach(file());
    await client.capture({ channel: WEB, text: "", assets: [asset] });
    await until(() => read(client.outbox)[0]?.state === "unreachable");

    expect(pool.assets).toEqual([asset]);
    expect(pool.captures).toEqual([]);

    lost = false;
    await client.drain();

    // The pair went again, and the pool answered the upload with what it held.
    expect(asked(transport).map(routeOf).slice(-2)).toEqual([
      `PUT /v1/assets/${asset}`,
      "POST /v1/captures",
    ]);
    expect(pool.assets).toEqual([asset]);
    expect(pool.captures).toHaveLength(1);
    expect(read(client.outbox)).toEqual([]);
  });

  it("keeps its bytes while a refusal stands, and loses them when it is dismissed", async () => {
    const store = createMemoryStore();
    const pool = aPool();
    const { client } = clientWith(store, (request) =>
      request.method === "POST"
        ? refusal(409, "capture-id-conflict")
        : pool.handler(request),
    );

    const asset = await client.attach(file());
    await client.capture({ channel: WEB, text: "", assets: [asset] });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("refused");
    expect(await store.readBlob(asset)).toBeDefined();

    await client.dismiss(read(client.outbox)[0]!.id);
    expect(await store.readBlob(asset)).toBeUndefined();
  });

  it("is one asset per file attached, as two uploads always were", async () => {
    const store = createMemoryStore();
    const { client } = clientWith(store, aPool().handler);

    const one = await client.attach(file());
    const other = await client.attach(file());

    expect(one).not.toBe(other);
    expect(await store.readBlob(one)).toBeDefined();
    expect(await store.readBlob(other)).toBeDefined();
  });
});

describe("bytes the store cannot answer for", () => {
  it("leave the capture to try again, a store that failed being no refusal", async () => {
    const store = createMemoryStore();
    const { client } = clientWith(
      {
        ...store,
        readBlob: () => Promise.reject(new Error("the database is gone")),
      },
      aPool().handler,
    );

    const asset = await client.attach(file());
    await client.capture({ channel: WEB, text: "", assets: [asset] });
    await until(() => read(client.outbox)[0]?.state === "unreachable");

    expect(read(client.outbox)[0]?.state).toBe("unreachable");
  });

  it("refuse the capture rather than retrying bytes that will never read", async () => {
    const store = createMemoryStore();
    await store.writeBlob("asset-1", unreadable());

    const { client } = clientWith(store, aPool().handler);
    await client.capture({ channel: WEB, text: "", assets: ["asset-1"] });
    await client.drain();

    expect(read(client.outbox)[0]?.state).toBe("refused");
    expect(read(client.outbox)[0]?.failure).toContain("asset-1");
  });

  it("are refused at the moment they are attached, where a person is looking", async () => {
    const { client } = clientWith(createMemoryStore(), aPool().handler);

    await expect(client.attach(unreadable())).rejects.toThrow();
  });
});

describe("a store that cannot forget the bytes", () => {
  it("still lets the capture land, and says what did not happen", async () => {
    const store = createMemoryStore();
    const reported: unknown[] = [];
    const pool = aPool();
    const transport = mockTransport(pool.handler);
    const client = createClient({
      transport,
      store: {
        ...store,
        removeBlob: () => Promise.reject(new Error("quota")),
      },
      now: clock.now,
      onError: (error) => reported.push(error),
    });
    clientOver.closing(client);

    const asset = await client.attach(file());
    await client.capture({ channel: WEB, text: "", assets: [asset] });
    await client.drain();

    expect(read(client.outbox)).toEqual([]);
    expect(pool.captures).toHaveLength(1);
    expect(reported).toHaveLength(1);
  });
});

describe("an edit naming bytes the store still holds", () => {
  it("sends them before the revision that names them", async () => {
    const store = createMemoryStore();
    await store.writeBlob("asset-1", file());
    await store.writeItems([aPicture("asset-1")]);

    const pool = aPool();
    const { client, transport } = clientWith(store, (request) =>
      routeOf(request) === "POST /v1/items/one/edit"
        ? json(200, { kind: "amended", item: aPicture("asset-1") })
        : pool.handler(request),
    );

    await until(() => read(client.queue).items.length > 0);
    await client.edit("one", aPicture("asset-1").payload, "web");
    await client.drain();

    expect(asked(transport).map(routeOf)).toEqual([
      "PUT /v1/assets/asset-1",
      "POST /v1/items/one/edit",
    ]);

    // Nothing else was waiting to name them, so they went with the edit.
    expect(await store.readBlob("asset-1")).toBeUndefined();
  });
});

describe("letting go of bytes no capture claimed", () => {
  it("removes what was attached for a capture that was never made", async () => {
    const store = createMemoryStore();
    const { client } = clientWith(store, aPool().handler);

    const asset = await client.attach(file());
    await client.detach(asset);

    expect(await store.readBlob(asset)).toBeUndefined();
    expect(client.assetContent(asset)).not.toMatch(/^blob:/);
  });

  it("leaves bytes a queued capture still names", async () => {
    const store = createMemoryStore();
    const { client, transport } = clientWith(store, aPool().handler);
    transport.unreachable(true);

    const asset = await client.attach(file());
    await client.capture({ channel: WEB, text: "", assets: [asset] });
    await client.detach(asset);

    expect(await store.readBlob(asset)).toBeDefined();
  });
});
