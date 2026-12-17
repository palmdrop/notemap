import { createHash } from "node:crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import { Rejected, Unusable } from "@notemap/core";
import type { Delivery, DeliveryOutcome, PayloadTypeName } from "@notemap/core";
import { linkTo, PLACE_ASSETS, type Renderer } from "@notemap/output-markdown";
import { afterEach, describe, expect, it } from "vitest";

import { createWebdavDestination } from "./destination";
import {
  bytes,
  deliveredAsset,
  delivery,
  destinationRow,
  resolverFor,
  TEXT,
} from "./testing/fixture";
import { startDavServer, type DavServer } from "./testing/dav-server";

const servers: DavServer[] = [];

afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

async function vault(): Promise<DavServer> {
  const server = await startDavServer();
  servers.push(server);
  return server;
}

const IMAGE = "image" as PayloadTypeName;

/** Links every asset it was handed, so the names they landed under are visible. */
const renderWithAssets: Renderer = (_delivery, where) => ({
  body: [...where.assets.values()]
    .map((name) => `![](${linkTo(name)})`)
    .join("\n"),
});

function adapter(server: DavServer, renderers = {}) {
  return createWebdavDestination({
    accepts: [TEXT, IMAGE],
    credentials: resolverFor(server),
    renderers,
  });
}

describe("reaching the account", () => {
  it("reports an account nothing declares as unreachable, naming it", async () => {
    const server = await vault();

    const outcome = await adapter(server).deliver(
      destinationRow({ account: "not-declared", root: "" }),
      delivery(),
    );

    expect(outcome).toEqual<DeliveryOutcome>({
      kind: "unreachable",
      detail: "no webdav account named not-declared",
    });
    expect(server.requests()).toEqual([]);
  });

  it("rejects settings it cannot read, which no later attempt fixes", async () => {
    const server = await vault();
    const row = { ...destinationRow({ root: "" }), settings: {} };

    expect(await adapter(server).deliver(row, delivery())).toMatchObject({
      kind: "rejected",
    });
  });

  /** An account added while the daemon runs is offered without a restart. */
  it("offers the accounts the host holds at the moment it is asked", async () => {
    const server = await vault();
    const names = ["home"];
    const live = createWebdavDestination({
      accepts: [TEXT],
      credentials: resolverFor(server),
      renderers: {},
      accounts: () => names,
    });
    const examples = () =>
      (
        live.settingsSchema["properties"] as Record<
          string,
          Record<string, unknown>
        >
      )["account"]?.["examples"];

    expect(examples()).toEqual(["home"]);
    names.push("work");
    expect(examples()).toEqual(["home", "work"]);
  });
});

describe("creating a note", () => {
  /** The vault is somebody's own folder: one that is not there is reported, never conjured. */
  it("reports a root that is not there as unreachable", async () => {
    const server = await vault();

    expect(
      await adapter(server).deliver(
        destinationRow({ root: "not/made" }),
        delivery({ arguments: { directory: "", filename: "note.md" } }),
      ),
    ).toMatchObject({ kind: "unreachable" });
    expect(server.files()).toEqual({});
  });

  /** The condition is the whole of it: asking first and then writing would lose one silently. */
  it("leaves one note and one refusal where two creates race for a name", async () => {
    const server = await vault();
    server.makeCollection("V");

    const create = (item: string) =>
      adapter(server).deliver(
        destinationRow({ root: "V" }),
        delivery({
          item,
          arguments: { directory: "", filename: "note.md" },
          content: { text: item },
        }),
      );

    const outcomes = await Promise.all([create("first"), create("second")]);

    expect(outcomes.map((each) => each.kind).sort()).toEqual([
      "delivered",
      "rejected",
    ]);
    expect(Object.keys(server.files())).toEqual(["V/note.md"]);
  });
});

describe("appending to a note", () => {
  const append = (server: DavServer, args: Record<string, string>) =>
    adapter(server).deliver(
      destinationRow({ root: "V" }),
      delivery({ capability: "append", arguments: args }),
    );

  /**
   * Somebody writes between the read and the write; the condition catches it,
   * and the re-read carries their line into the result.
   */
  it("does not lose a write that landed between the read and the write", async () => {
    const server = await vault();
    server.put("V/daily.md", "the first line\n");
    server.interceptOnce("PUT", () => {
      server.put("V/daily.md", "the first line\nsomebody else's line\n");
    });

    const outcome = await append(server, { path: "daily.md" });

    expect(outcome).toMatchObject({ kind: "delivered" });
    const note = server.files()["V/daily.md"] ?? "";
    expect(note).toContain("somebody else's line");
    expect(note).toContain('"text": "a thought"');
  });

  /**
   * Contention is retryable and the delivery runner's business. Rejecting would
   * abandon a routing decision at once over somebody else typing.
   */
  it("gives up as unreachable where every attempt loses the race", async () => {
    const server = await vault();
    server.put("V/daily.md", "the first line\n");

    let writes = 0;
    for (let each = 0; each < 8; each += 1) {
      server.interceptOnce("PUT", () => {
        writes += 1;
        server.put("V/daily.md", `written over ${writes}\n`);
      });
    }

    expect(await append(server, { path: "daily.md" })).toMatchObject({
      kind: "unreachable",
      detail: /4 attempts/,
    });
    expect(writes).toBe(4);
  });

  /**
   * A gzipping proxy in front of the server is the ordinary way a strong
   * validator becomes weak, and `If-Match` compares strongly — so this would
   * otherwise report four rounds of contention that never happened.
   */
  it("names a weak ETag rather than reporting a race it did not lose", async () => {
    const server = await vault();
    server.put("V/daily.md", "the first line\n");
    server.weakenEtags();

    const outcome = await adapter(server).deliver(
      destinationRow({ root: "V" }),
      delivery({
        capability: "append",
        arguments: { path: "daily.md" },
      }),
    );

    expect(outcome).toMatchObject({
      kind: "unreachable",
      detail: expect.stringMatching(/weak ETag/),
    });
    expect(server.requests().filter((each) => each.startsWith("PUT"))).toEqual(
      [],
    );
  });
});

describe("creating or appending, decided here", () => {
  const send = (server: DavServer, args: Record<string, string>) =>
    adapter(server).deliver(
      destinationRow({ root: "V" }),
      delivery({ capability: "create-or-append", arguments: args }),
    );

  it("passes over a folder holding the derived name on a server that lists it", async () => {
    const server = await vault();
    server.makeCollection("V/drafts/a-thought.md");
    server.listCollections();

    const outcome = await send(server, { path: "drafts/" });

    expect(outcome).toMatchObject({ pointer: "drafts/a-thought-1.md" });
  });

  it("moves on where the derived name is taken between the read and the write", async () => {
    const server = await vault();
    server.makeCollection("V/drafts");
    server.interceptOnce("PUT", () => {
      server.put("V/drafts/a-thought.md", "theirs\n");
    });

    const outcome = await send(server, { path: "drafts/" });

    expect(outcome).toMatchObject({ pointer: "drafts/a-thought-1.md" });
    expect(server.files()["V/drafts/a-thought.md"]).toBe("theirs\n");
  });
});

describe("assets", () => {
  const withImages = (server: DavServer) =>
    adapter(server, { [IMAGE]: renderWithAssets });

  const ONE = "a".repeat(64);

  /** Uploaded once even where the note has to be re-read and written again. */
  it("does not upload an asset a second time when an append loses a race", async () => {
    const server = await vault();
    server.put("V/daily.md", "the first line\n");
    const photo = deliveredAsset("one", "photo.png", bytes("PNG"), ONE);

    server.interceptOnce("PUT", () => undefined); // the asset's own PUT
    server.interceptOnce("PUT", () => {
      server.put("V/daily.md", "somebody else got there\n");
    });

    const outcome = await withImages(server).deliver(
      destinationRow({ root: "V" }),
      delivery({
        type: IMAGE,
        capability: "append",
        arguments: { path: "daily.md" },
        assets: [photo],
      }),
    );

    expect(outcome).toMatchObject({ kind: "delivered" });
    expect(photo.opens()).toBe(1);
  });
});

/**
 * `DeliveredAsset.open` is lazy because a delivery may be carrying an hour of
 * audio, and the whole of that is given up if the bytes are gathered into one
 * buffer to be measured before the request goes.
 */
describe("an asset is streamed, not buffered", () => {
  it("sends the bytes chunked, with no length taken first", async () => {
    const server = await vault();
    server.makeCollection("V");

    await adapter(server, { [IMAGE]: renderWithAssets }).deliver(
      destinationRow({ root: "V" }),
      delivery({
        type: IMAGE,
        arguments: { directory: "", filename: "a.md" },
        assets: [
          deliveredAsset(
            "one",
            "long.wav",
            bytes("many bytes"),
            "c".repeat(64),
          ),
        ],
      }),
    );

    expect(server.arrivedChunked("V/long-cccccccc.wav")).toBe(true);
    // The note is a string the adapter already holds, so it is measured.
    expect(server.arrivedChunked("V/a.md")).toBe(false);
  });
});

describe("probing a webdav destination", () => {
  it("resolves for a folder that is there, without writing anything", async () => {
    const server = await vault();
    server.makeCollection("Notes");

    await expect(
      adapter(server).probe?.(destinationRow({ root: "Notes" })),
    ).resolves.toBeUndefined();

    expect(server.requests()).toEqual(["PROPFIND /Notes"]);
    expect(server.files()).toEqual({});
  });

  it("resolves for a blank root, which is the account's own folder", async () => {
    const server = await vault();

    await expect(
      adapter(server).probe?.(destinationRow({ root: "" })),
    ).resolves.toBeUndefined();
  });

  /** The filesystem kind says this of a root that is a file; nothing here did. */
  it("rejects a root that is a note rather than a folder", async () => {
    const server = await vault();
    server.put("a-note.md", "a thought\n");

    await expect(
      adapter(server).probe?.(destinationRow({ root: "a-note.md" })),
    ).rejects.toThrow(/is a file rather than a folder/);
  });

  it("rejects a folder that is not there, naming it", async () => {
    const server = await vault();

    await expect(
      adapter(server).probe?.(destinationRow({ root: "Nowhere" })),
    ).rejects.toThrow(/Nowhere is not there/);
  });

  /**
   * Still not `unreachable` — a retry is not what gets there — but not a
   * refusal either: nothing was reached, so nothing refused anything.
   */
  it("calls an account nothing declares unusable, being neither reached nor refused", async () => {
    const server = await vault();

    await expect(
      adapter(server).probe?.(
        destinationRow({ account: "not-declared", root: "" }),
      ),
    ).rejects.toThrow(Unusable);
  });

  it("rejects credentials the server would not take", async () => {
    const server = await vault();
    const kind = createWebdavDestination({
      accepts: [TEXT],
      credentials: () =>
        Promise.resolve({
          baseUrl: server.baseUrl,
          username: server.username,
          password: "the old one",
        }),
    });

    await expect(kind.probe?.(destinationRow({ root: "" }))).rejects.toThrow(
      /credentials were refused, with 401/,
    );
  });

  /** The likeliest way a wrong base URL presents, and a bare number says nothing. */
  it("says what a 405 means rather than only its number", async () => {
    const server = createServer((_request, response) =>
      response.writeHead(405).end(),
    );
    await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
    const { port } = server.address() as AddressInfo;
    const kind = createWebdavDestination({
      accepts: [TEXT],
      credentials: () =>
        Promise.resolve({
          baseUrl: `http://127.0.0.1:${port}`,
          username: "alice",
          password: "an-app-password",
        }),
    });

    try {
      await expect(kind.probe?.(destinationRow({ root: "" }))).rejects.toThrow(
        /does not answer PROPFIND/,
      );
    } finally {
      await new Promise<void>((shut) => server.close(() => shut()));
    }
  });

  it("is unreachable, not rejected, where nothing answered at all", async () => {
    const server = await vault();
    const gone = server.baseUrl;
    await server.close();
    servers.splice(servers.indexOf(server), 1);

    const kind = createWebdavDestination({
      accepts: [TEXT],
      credentials: () =>
        Promise.resolve({
          baseUrl: gone,
          username: "alice",
          password: "an-app-password",
        }),
    });

    const failed = await kind
      .probe?.(destinationRow({ root: "" }))
      .catch((cause: unknown) => cause);

    expect(failed).toBeInstanceOf(Error);
    expect(failed).not.toBeInstanceOf(Rejected);
  });
});

/** An attachment whose blob is its real digest, as the pool's would be. */
function attachment(
  slot: string,
  filename: string,
  content: string | Uint8Array,
) {
  const held = typeof content === "string" ? bytes(content) : content;
  return deliveredAsset(
    slot,
    filename,
    held,
    createHash("sha256").update(held).digest("hex"),
  );
}

function placing(
  directory: string,
  attached: ReturnType<typeof attachment>[],
  folder?: "create" | "require",
): Delivery {
  return delivery({
    capability: PLACE_ASSETS,
    arguments: { directory, ...(folder === undefined ? {} : { folder }) },
    attached,
  });
}

describe("placing a capture's attachments alone", () => {
  it("downloads a file to compare only where its size matches", async () => {
    const server = await vault();
    server.put("library/paper.pdf", "a longer file");

    await adapter(server).deliver(
      destinationRow({ root: "" }),
      placing("library", [attachment("000", "paper.pdf", "ours")]),
    );

    expect(server.requests()).not.toContain("GET /library/paper.pdf");
  });

  it("downloads every colliding file where the server answers no size", async () => {
    const server = await vault();
    server.withholdSizes();
    server.put("library/paper.pdf", "theirs");

    await adapter(server).deliver(
      destinationRow({ root: "" }),
      placing("library", [attachment("000", "paper.pdf", "ours")]),
    );

    expect(server.requests()).toContain("GET /library/paper.pdf");
    expect(server.files()["library/paper-1.pdf"]).toBe("ours");
  });

  it("asks after no name in a folder that is not there", async () => {
    const server = await vault();

    await adapter(server).deliver(
      destinationRow({ root: "" }),
      placing("library", [attachment("000", "paper.pdf", "PDF")]),
    );

    expect(server.requests()).not.toContain("PROPFIND /library/paper.pdf");
    expect(server.files()).toEqual({ "library/paper.pdf": "PDF" });
  });

  it("is retried where the name is taken between the walk and the write", async () => {
    const server = await vault();
    server.makeCollection("library");
    server.interceptOnce("PUT", () => server.put("library/paper.pdf", "x"));

    const outcome = await adapter(server).deliver(
      destinationRow({ root: "" }),
      placing("library", [attachment("000", "paper.pdf", "ours")]),
    );

    expect(outcome).toMatchObject({ kind: "unreachable" });
    expect(server.files()).toEqual({ "library/paper.pdf": "x" });
  });
});
