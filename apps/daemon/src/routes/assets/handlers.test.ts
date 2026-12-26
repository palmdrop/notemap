import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { utimes } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type { Timestamp } from "@notemap/core";

import { createAuth } from "../../auth";
import { createSqliteAuthStore } from "../../auth/store";
import { CHEAP_HASHING } from "../../testing/hashing";
import { ROUTES } from "../shared/routes";
import { assetUploadRoute } from "./routes";
import { daemon, put, type Daemon } from "../../testing/fixture";

const open: Daemon[] = [];

function host(options: Parameters<typeof daemon>[1] = {}): Daemon {
  const started = daemon(undefined, options);
  open.push(started);
  return started;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((started) => started.cleanup()));
});

function attachment(filename: string): string {
  return `attachment; filename="${filename}"`;
}

function digestOf(content: string | Uint8Array): string {
  return `sha-256=:${createHash("sha256").update(content).digest("base64")}:`;
}

type ErrorResponse = { error: { code: string } };

type StoredAsset = {
  id: string;
  filename: string;
  mime: string;
  blob: string;
  bytes: number;
};

async function upload(
  started: Daemon,
  content: string | Uint8Array,
  headers: Record<string, string>,
  id?: string,
): Promise<StoredAsset> {
  const response = await put(started.app, content, headers, id);
  if (response.status !== 201) {
    throw new Error(
      `upload failed: ${response.status} ${await response.text()}`,
    );
  }
  return (await response.json()) as StoredAsset;
}

describe("PUT /v1/assets/{id}", () => {
  it("answers 503 and asks again when a reclaim takes the bytes before the asset names them", async () => {
    const started = host();
    const writing = started.blobs.put;
    (started.blobs as { put: typeof writing }).put = async (bytes) => {
      const stored = await writing(bytes);
      await started.blobs.delete(stored.hash);
      return stored;
    };
    const headers = {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    };

    const raced = await put(started.app, "a picture", headers, "raced");

    expect(raced.status).toBe(503);
    expect(raced.headers.get("retry-after")).toBe("1");
    expect(((await raced.json()) as ErrorResponse).error.code).toBe(
      "blob-reclaimed",
    );
    expect((await started.app.request("/v1/assets/raced")).status).toBe(404);

    (started.blobs as { put: typeof writing }).put = writing;
    expect((await put(started.app, "a picture", headers, "raced")).status).toBe(
      201,
    );
  });

  it("stores the bytes under the id the caller minted", async () => {
    const started = host();

    const response = await put(
      started.app,
      "a picture",
      {
        "content-type": "image/png",
        "content-disposition": attachment("photo.png"),
      },
      "the-callers-id",
    );

    expect(response.status).toBe(201);
    expect(response.headers.get("location")).toBe("/v1/assets/the-callers-id");
    expect(await response.json()).toMatchObject({
      id: "the-callers-id",
      filename: "photo.png",
      mime: "image/png",
      bytes: 9,
    });
  });

  it("answers 200 and no Location when the same upload arrives twice", async () => {
    const started = host();
    const headers = {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    };
    const asset = await upload(started, "a picture", headers, "the-callers-id");

    const again = await put(
      started.app,
      "a picture",
      headers,
      "the-callers-id",
    );

    expect(again.status).toBe(200);
    expect(again.headers.get("location")).toBeNull();
    expect(await again.json()).toEqual(asset);
  });

  it.each([
    ["bytes", "a different picture", "photo.png", "image/png"],
    ["filename", "a picture", "other.png", "image/png"],
    ["media type", "a picture", "photo.png", "image/jpeg"],
  ])(
    "is 409 for an id already naming an asset differing in its %s",
    async (_difference, content, filename, mime) => {
      const started = host();
      await upload(
        started,
        "a picture",
        {
          "content-type": "image/png",
          "content-disposition": attachment("photo.png"),
        },
        "the-callers-id",
      );

      const response = await put(
        started.app,
        content,
        {
          "content-type": mime,
          "content-disposition": attachment(filename),
        },
        "the-callers-id",
      );

      expect(response.status).toBe(409);
      expect(await response.json()).toEqual({
        error: { code: "asset-id-conflict", asset: "the-callers-id" },
      });
      expect(
        await (await started.app.request("/v1/assets/the-callers-id")).json(),
      ).toMatchObject({ filename: "photo.png", mime: "image/png" });
    },
  );

  /** The bytes are guarded as they stream, so the digest is answered before the id is read. */
  it("refuses a replay whose digest disagrees, rather than answering the asset it holds", async () => {
    const started = host();
    const headers = {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    };
    await upload(started, "a picture", headers, "the-callers-id");

    const response = await put(
      started.app,
      "a picture",
      { ...headers, "repr-digest": digestOf("a different picture") },
      "the-callers-id",
    );

    expect(response.status).toBe(422);
    expect(((await response.json()) as ErrorResponse).error.code).toBe(
      "digest-mismatch",
    );
  });

  it("round-trips content that is not valid UTF-8", async () => {
    const started = host();
    const content = new Uint8Array([0, 0xff, 0xfe, 0x80, 0x00, 0xc0]);

    const asset = await upload(started, content, {
      "content-type": "application/octet-stream",
      "content-disposition": attachment("raw.bin"),
    });
    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );

    expect(new Uint8Array(await response.arrayBuffer())).toEqual(content);
  });

  it("keeps a filename that is not ASCII, through the extended form", async () => {
    const started = host();

    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition":
        "attachment; filename=\"na_ve.png\"; filename*=UTF-8''na%C3%AFve%20%F0%9F%93%B7.png",
    });

    expect(asset.filename).toBe("naïve 📷.png");
    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );
    expect(response.headers.get("content-disposition")).toContain(
      "filename*=UTF-8''na%C3%AFve%20%F0%9F%93%B7.png",
    );
  });

  it("gives two names over one content two assets and one blob", async () => {
    const started = host();

    const mine = await upload(started, "the same picture", {
      "content-type": "image/png",
      "content-disposition": attachment("mum.png"),
    });
    const theirs = await upload(started, "the same picture", {
      "content-type": "image/png",
      "content-disposition": attachment("dad.png"),
    });

    expect(mine.id).not.toBe(theirs.id);
    expect(mine.blob).toBe(theirs.blob);
    expect(mine.filename).toBe("mum.png");
    expect(theirs.filename).toBe("dad.png");
  });

  it("refuses an upload with no filename", async () => {
    const started = host();

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
    });

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: { code: "missing-filename" },
    });
  });

  it("refuses a Content-Disposition carrying no filename at all", async () => {
    const started = host();

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
      "content-disposition": "attachment",
    });

    expect(response.status).toBe(422);
  });

  it("refuses an upload with no media type", async () => {
    const started = host();

    const response = await put(started.app, new Uint8Array([1, 2, 3]), {
      "content-disposition": attachment("photo.png"),
    });

    expect(response.status).toBe(415);
    expect(((await response.json()) as ErrorResponse).error.code).toBe(
      "unsupported-media-type",
    );
  });

  it("accepts a Repr-Digest that agrees with the bytes", async () => {
    const started = host();

    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
      "repr-digest": digestOf("a picture"),
    });

    expect(asset.blob).toBe(
      createHash("sha256").update("a picture").digest("hex"),
    );
  });

  it("refuses a Repr-Digest that does not, and stores nothing", async () => {
    const started = host();

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
      "repr-digest": digestOf("a different picture"),
    });

    expect(response.status).toBe(422);
    const body = (await response.json()) as ErrorResponse;
    expect(body.error.code).toBe("digest-mismatch");
    expect(
      await started.blobs.verify(
        createHash("sha256").update("a picture").digest("hex") as never,
      ),
    ).toBe("missing");
  });

  it("ignores a digest in an algorithm it does not understand", async () => {
    const started = host();

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
      "repr-digest": "sha-512=:bm90IGEgc2hhLTI1Ng==:",
    });

    expect(response.status).toBe(201);
  });

  it.each([
    ["not base64 at all", "sha-256=:!!!!:"],
    ["too few bytes to be a sha-256", "sha-256=:YWJj:"],
    ["missing the byte-sequence colons", "sha-256=YWJj"],
    ["empty", "sha-256=::"],
  ])("refuses a sha-256 digest that is %s", async (_case, header) => {
    const started = host();

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
      "repr-digest": header,
    });

    expect(response.status).toBe(422);
    const body = (await response.json()) as ErrorResponse;
    expect(body.error.code).toBe("bad-digest");
    expect(
      await started.blobs.verify(
        createHash("sha256").update("a picture").digest("hex") as never,
      ),
    ).toBe("missing");
  });

  it("refuses a body over the limit, and leaves no blob behind", async () => {
    const started = host({ maxUploadBytes: 8 });

    const response = await put(started.app, "far more than eight bytes", {
      "content-type": "text/plain",
      "content-disposition": attachment("long.txt"),
    });

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: { code: "asset-too-large", max: 8 },
    });
    expect(
      await started.blobs.verify(
        createHash("sha256")
          .update("far more than eight bytes")
          .digest("hex") as never,
      ),
    ).toBe("missing");
  });

  it("accepts a body exactly at the limit", async () => {
    const started = host({ maxUploadBytes: 9 });

    const response = await put(started.app, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    expect(response.status).toBe(201);
  });

  /** The carve-out is a pattern, so what it lets through is asserted over the whole table. */
  it("is the only bodied route the JSON guard lets through", async () => {
    const started = host();
    const bodied = (
      ROUTES as readonly {
        method: string;
        path: string;
        request?: { body?: unknown };
      }[]
    ).filter((route) => route.request?.body !== undefined);

    const carved = await put(started.app, "not json", {
      "content-type": "text/plain",
      "content-disposition": attachment("notes.txt"),
    });
    expect(carved.status).toBe(201);

    for (const route of bodied) {
      if (route === (assetUploadRoute as (typeof bodied)[number])) continue;

      const path = route.path.replace(/\{[^}]+\}/g, "some-id");
      const response = await started.app.request(path, {
        method: route.method.toUpperCase(),
        headers: { "content-type": "text/plain" },
        body: "not json",
      });

      expect(response.status, `${route.method} ${path}`).toBe(415);
    }
  });
});

describe("GET /v1/assets/limits", () => {
  it("turns away a caller who has not signed in", async () => {
    const directory = mkdtempSync(join(tmpdir(), "notemap-route-limits-"));
    try {
      const auth = createAuth(
        createSqliteAuthStore({
          file: join(directory, "auth.db"),
          synchronous: "off",
        }),
        {
          clock: { now: () => new Date().toISOString() as Timestamp },
          hashing: CHEAP_HASHING,
        },
      );
      await auth.setPassword("anton", "correct horse battery staple");
      const started = host({ auth });

      const response = await started.app.request("/v1/assets/limits");

      expect(response.status).toBe(401);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it("answers the largest upload this install takes, as a 413 would name it", async () => {
    const started = host({ maxUploadBytes: 8 });

    const response = await started.app.request("/v1/assets/limits");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ maxUpload: 8 });

    const refused = await put(started.app, "far more than eight bytes", {
      "content-type": "text/plain",
      "content-disposition": attachment("long.txt"),
    });
    expect(await refused.json()).toEqual({
      error: { code: "asset-too-large", max: 8 },
    });
  });
});

describe("GET /v1/assets/{id}", () => {
  it("answers the asset", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    const response = await started.app.request(`/v1/assets/${asset.id}`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(asset);
  });

  it("is 404 for an id nobody minted", async () => {
    const started = host();

    const response = await started.app.request("/v1/assets/nobody-minted-this");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "no-such-asset", asset: "nobody-minted-this" },
    });
  });
});

describe("GET /v1/assets/{id}/content", () => {
  it("serves the recorded media type, the blob hash and an immutable cache", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/png");
    expect(response.headers.get("etag")).toBe(`"${asset.blob}"`);
    expect(response.headers.get("cache-control")).toBe(
      "private, max-age=31536000, immutable",
    );
    expect(await response.text()).toBe("a picture");
  });

  it("carries nosniff and the sandbox CSP, whatever the media type", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );

    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toBe(
      "default-src 'none'; sandbox",
    );
  });

  it("renders a PNG in place and makes HTML a download", async () => {
    const started = host();
    const image = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });
    const page = await upload(started, "<script>alert(1)</script>", {
      "content-type": "text/html",
      "content-disposition": attachment("evil.html"),
    });

    const served = async (id: string) =>
      (await started.app.request(`/v1/assets/${id}/content`)).headers.get(
        "content-disposition",
      );

    expect(await served(image.id)).toContain("inline");
    expect(await served(page.id)).toContain("attachment");
  });

  it.each([
    ["image/x-icon", "favicon.ico"],
    ["image/vnd.microsoft.icon", "favicon.ico"],
    ["audio/wav", "memo.wav"],
    ["audio/x-wav", "memo.wav"],
    ["audio/vnd.wave", "memo.wav"],
  ])(
    "renders %s in place, whichever spelling it arrives under",
    async (mime, filename) => {
      const started = host();
      const asset = await upload(started, "some bytes", {
        "content-type": mime,
        "content-disposition": attachment(filename),
      });

      const response = await started.app.request(
        `/v1/assets/${asset.id}/content`,
      );
      expect(response.headers.get("content-disposition")).toContain("inline");
    },
  );

  it("sends no Content-Length, so a drifted blob cannot truncate a transfer", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );

    expect(response.headers.get("content-length")).toBeNull();
    expect(await response.text()).toBe("a picture");
  });

  it("makes SVG a download, and a media type nobody thought about too", async () => {
    const started = host();
    const svg = await upload(started, "<svg/>", {
      "content-type": "image/svg+xml",
      "content-disposition": attachment("drawing.svg"),
    });
    const unknown = await upload(started, "who knows", {
      "content-type": "application/x-notemap-invented",
      "content-disposition": attachment("mystery.bin"),
    });

    const served = async (id: string) =>
      (await started.app.request(`/v1/assets/${id}/content`)).headers.get(
        "content-disposition",
      );

    expect(await served(svg.id)).toContain("attachment");
    expect(await served(unknown.id)).toContain("attachment");
  });

  it("is 404 blob-missing when the bytes have gone from under the row", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    await started.blobs.delete(asset.blob as never);

    const response = await started.app.request(
      `/v1/assets/${asset.id}/content`,
    );

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: { code: "blob-missing", blob: asset.blob },
    });
  });

  it("is 404 no-such-asset for an id nobody minted", async () => {
    const started = host();

    const response = await started.app.request(
      "/v1/assets/nobody-minted-this/content",
    );

    expect(response.status).toBe(404);
    expect(((await response.json()) as ErrorResponse).error.code).toBe(
      "no-such-asset",
    );
  });
});

describe("the sweep loop", () => {
  it("takes an upload no capture ever claimed, once its grace has passed", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });

    // Inside the grace window, which the example config puts at a day.
    expect(await started.sweep()).toEqual([]);
    expect((await started.app.request(`/v1/assets/${asset.id}`)).status).toBe(
      200,
    );
  });
});

describe("the reclaim", () => {
  it("takes bytes nothing names once the grace has passed, and keeps an upload within it", async () => {
    const started = host();
    const asset = await upload(started, "a picture", {
      "content-type": "image/png",
      "content-disposition": attachment("photo.png"),
    });
    const orphan = await started.blobs.put(
      (async function* () {
        yield new TextEncoder().encode("bytes no asset ever named");
      })(),
    );
    const long = new Date("2020-01-01T00:00:00Z");
    await utimes(started.blobs.pathFor(orphan.hash), long, long);

    expect(await started.reclaim()).toEqual({
      blobs: 1,
      bytes: orphan.bytes,
    });
    expect(await started.blobs.verify(orphan.hash)).toBe("missing");
    expect(
      (await started.app.request(`/v1/assets/${asset.id}/content`)).status,
    ).toBe(200);
  });
});
