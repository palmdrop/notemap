import { afterEach, describe, expect, it } from "vitest";

import { captureMany, daemon, type Daemon } from "../../testing/fixture";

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

describe("GET /v1/feed", () => {
  it("reads newest first, with no next on a single page", async () => {
    const app = serving();
    const ids = await captureMany(app, 3);

    const response = await app.request("/v1/feed");
    const slice = await body(response);

    expect(response.status).toBe(200);
    expect(slice).toMatchObject({
      values: [...ids].reverse().map((id) => ({ id })),
    });
    expect(slice).not.toHaveProperty("next");
  });

  it("pages to exhaustion by following next, without repeating or dropping", async () => {
    const app = serving();
    const ids = await captureMany(app, 5);

    const seen: string[] = [];
    let url = "/v1/feed?limit=2&order=oldest-first";
    let pages = 0;

    while (true) {
      const slice: { values: { id: string }[]; next?: string } = await body(
        await app.request(url),
      );
      seen.push(...slice.values.map((item) => item.id));
      pages += 1;
      if (slice.next === undefined) break;
      url = slice.next;
    }

    expect(seen).toEqual(ids);
    expect(pages).toBe(3);
  });

  it("hands back a next URL that needs no reassembly", async () => {
    const app = serving();
    await captureMany(app, 3);

    const slice: { next?: string } = await body(
      await app.request("/v1/feed?limit=1&order=oldest-first"),
    );
    const next = new URL(slice.next ?? "", "http://localhost");

    expect(next.pathname).toBe("/v1/feed");
    expect(next.searchParams.get("order")).toBe("oldest-first");
    expect(next.searchParams.get("limit")).toBe("1");
    expect(next.searchParams.get("after")).toBe(
      "2026-08-08T09:00:00.000Z,0198f0c2-0000-7000-8000-000000000000",
    );
  });

  it("takes a bare timestamp as a coarse entry point", async () => {
    const app = serving();
    const ids = await captureMany(app, 5);

    const slice: { values: { id: string }[] } = await body(
      await app.request(
        "/v1/feed?order=oldest-first&after=2026-08-08T09:02:00.000Z",
      ),
    );

    expect(slice.values.map((item) => item.id)).toEqual(ids.slice(3));
  });

  it("reads the other direction from a position it was handed", async () => {
    const app = serving();
    const ids = await captureMany(app, 5);

    const newest: { next?: string } = await body(
      await app.request("/v1/feed?limit=2"),
    );
    const position = new URL(
      newest.next ?? "",
      "http://localhost",
    ).searchParams.get("after");
    const back: { values: { id: string }[] } = await body(
      await app.request(
        `/v1/feed?order=oldest-first&after=${encodeURIComponent(position ?? "")}`,
      ),
    );

    expect(back.values.map((item) => item.id)).toEqual([ids[4]]);
  });

  it("refuses a limit above the maximum rather than clamping it", async () => {
    const app = serving();

    const response = await app.request("/v1/feed?limit=501");

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: { code: "limit-too-large", limit: 501, max: 500 },
    });
  });

  it("refuses a limit that is not a count", async () => {
    const app = serving();

    for (const limit of ["0", "abc", "-1", "2.5", ""]) {
      const response = await app.request(`/v1/feed?limit=${limit}`);
      expect(response.status).toBe(422);
      expect(await body(response)).toMatchObject({
        error: { code: "bad-limit", limit },
      });
    }
  });

  it("refuses an order it does not have", async () => {
    const app = serving();

    const response = await app.request("/v1/feed?order=sideways");

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: {
        code: "bad-order",
        order: "sideways",
        allowed: ["newest-first", "oldest-first"],
      },
    });
  });

  it("refuses a position that names no instant", async () => {
    const app = serving();

    const response = await app.request("/v1/feed?after=half%20past%20four");

    expect(response.status).toBe(422);
    expect(await body(response)).toEqual({
      error: { code: "bad-position", after: "half past four" },
    });
  });
});
