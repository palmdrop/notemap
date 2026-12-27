import { afterEach, describe, expect, it } from "vitest";

import {
  daemon,
  envelope,
  NOTE,
  post,
  WEB,
  type Daemon,
} from "../../testing/fixture";

const open: Daemon[] = [];

function serving(...args: Parameters<typeof daemon>) {
  const host = daemon(...args);
  open.push(host);
  return host.app;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
});

const body = (response: Response) => response.json() as Promise<never>;

describe("POST /v1/captures", () => {
  it("answers 201 with the outcome, and names the item in Location", async () => {
    const app = serving();

    const response = await post(app, envelope({ id: "item-1" }));

    expect(response.status).toBe(201);
    expect(response.headers.get("content-type")).toBe(
      "application/json; charset=utf-8",
    );
    expect(response.headers.get("location")).toBe("/v1/items/item-1");
    expect(await body(response)).toMatchObject({
      kind: "captured",
      item: { id: "item-1", source: WEB, payload: { type: NOTE } },
    });
  });

  it("answers a replay 200, saying which identity matched", async () => {
    const app = serving();
    const replayed = envelope({ id: "item-1" });

    await post(app, replayed);
    const again = await post(app, replayed);

    expect(again.status).toBe(200);
    expect(again.headers.get("location")).toBeNull();
    expect(await body(again)).toMatchObject({
      kind: "already-captured",
      matchedOn: "id",
    });
  });

  it("captures from a source no config declares", async () => {
    const app = serving();

    const response = await post(app, envelope({ source: "curl" }));

    expect(response.status).toBe(201);
    expect(await body(response)).toMatchObject({ item: { source: "curl" } });
  });

  it("puts the Location it returned at a path that resolves", async () => {
    const app = serving();
    const created = await post(app, envelope({ id: "needs escaping/1" }));

    const location = created.headers.get("location") ?? "";
    const item = await app.request(location);

    expect(item.status).toBe(200);
    expect(await body(item)).toMatchObject({ id: "needs escaping/1" });
  });
});

describe("a capture the pool refuses", () => {
  it("answers 409 when the id exists and the content differs", async () => {
    const app = serving();
    await post(app, envelope({ id: "item-1", text: "a thought" }));

    const conflicting = await post(
      app,
      envelope({ id: "item-1", text: "another thought" }),
    );

    expect(conflicting.status).toBe(409);
    expect(await body(conflicting)).toEqual({
      error: { code: "capture-id-conflict", existing: "item-1" },
    });
  });

  it("answers 409 when the source identity exists and the content differs", async () => {
    const app = serving();
    await post(app, envelope({ id: "item-1", sourceItemId: "src-a" }));

    const changed = await post(
      app,
      envelope({ id: "item-2", sourceItemId: "src-a", text: "edited" }),
    );

    expect(changed.status).toBe(409);
    expect(await body(changed)).toEqual({
      error: { code: "source-item-changed", existing: "item-1" },
    });
  });

  it("answers 422 for a payload type nothing declares", async () => {
    const app = serving();

    const response = await post(app, {
      ...envelope(),
      payload: { ...envelope().payload, type: "video" },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: { code: "unknown-payload-type", type: "video" },
    });
  });

  it("answers 422 with the issues when the payload fails its schema", async () => {
    const app = serving();

    const response = await post(app, {
      ...envelope(),
      payload: { ...envelope().payload, content: { text: 12 } },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: {
        code: "payload-invalid",
        issues: [{ path: "/text", keyword: "type" }],
      },
    });
  });
});

describe("a body the daemon cannot read as an envelope", () => {
  it("answers 400 malformed-json for something that is not JSON", async () => {
    const app = serving();

    const response = await app.request("/v1/captures", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{not json",
    });

    expect(response.status).toBe(400);
    expect(await body(response)).toEqual({ error: { code: "malformed-json" } });
  });

  it("answers 400 malformed-envelope naming the missing field", async () => {
    const app = serving();
    const { source, ...withoutSource } = envelope();
    void source;

    const response = await post(app, withoutSource);

    expect(response.status).toBe(400);
    expect(await body(response)).toEqual({
      error: {
        code: "malformed-envelope",
        issues: [{ path: "/source", keyword: "required" }],
      },
    });
  });

  it("names a field of the wrong type", async () => {
    const app = serving();

    const response = await post(app, { ...envelope(), sourceItemId: 7 });

    expect(response.status).toBe(400);
    expect(await body(response)).toMatchObject({
      error: { issues: [{ path: "/sourceItemId", keyword: "type" }] },
    });
  });

  it("refuses a key it does not know rather than dropping it", async () => {
    const app = serving();

    const response = await post(app, { ...envelope(), capturedat: "typo" });

    expect(response.status).toBe(400);
    expect(await body(response)).toMatchObject({
      error: {
        code: "malformed-envelope",
        issues: [{ path: "/capturedat", keyword: "additionalProperties" }],
      },
    });
  });

  it("answers 415 when the body is not declared as application/json", async () => {
    const app = serving();

    for (const contentType of ["text/plain", "text/json", "application/xml"]) {
      const response = await app.request("/v1/captures", {
        method: "POST",
        headers: { "content-type": contentType },
        body: JSON.stringify(envelope()),
      });

      expect(response.status, contentType).toBe(415);
      expect(await body(response)).toEqual({
        error: { code: "unsupported-media-type", contentType },
      });
    }
  });

  it("accepts application/json with parameters on it", async () => {
    const app = serving();

    const response = await app.request("/v1/captures", {
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: JSON.stringify(envelope()),
    });

    expect(response.status).toBe(201);
  });

  it("answers 400 for a capturedAt that names no instant", async () => {
    const app = serving();

    const response = await post(app, envelope({ capturedAt: "yesterday" }));

    expect(response.status).toBe(400);
    expect(await body(response)).toEqual({
      error: {
        code: "malformed-envelope",
        issues: [{ path: "/capturedAt", keyword: "format" }],
      },
    });
  });
});

describe("the instants a capture may name", () => {
  it("normalises an offset to UTC before the pool sees it", async () => {
    const app = serving();

    const response = await post(
      app,
      envelope({ capturedAt: "2026-08-08T09:00:00+02:00" }),
    );

    expect(response.status).toBe(201);
    expect(await body(response)).toMatchObject({
      item: { createdAt: "2026-08-08T07:00:00.000Z" },
    });
  });

  it("takes a date alone as midnight UTC", async () => {
    const app = serving();

    const response = await post(app, envelope({ capturedAt: "2026-08-08" }));

    expect(response.status).toBe(201);
    expect(await body(response)).toMatchObject({
      item: { createdAt: "2026-08-08T00:00:00.000Z" },
    });
  });

  it("refuses a date-time with no offset rather than guessing a zone", async () => {
    const app = serving();

    const response = await post(
      app,
      envelope({ capturedAt: "2026-08-08T09:00:00" }),
    );

    expect(response.status).toBe(400);
    expect(await body(response)).toMatchObject({
      error: { issues: [{ path: "/capturedAt", keyword: "format" }] },
    });
  });

  it("refuses a date that does not exist", async () => {
    const app = serving();

    const response = await post(app, envelope({ capturedAt: "2026-02-31" }));

    expect(response.status).toBe(400);
  });
});
