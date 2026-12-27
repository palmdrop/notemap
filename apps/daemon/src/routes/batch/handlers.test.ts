import { afterEach, describe, expect, it } from "vitest";

import { MAX_BATCH } from "../../constants";
import { captureMany, daemon, send, type Daemon } from "../../testing/fixture";

const open: Daemon[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
});

function serving(): Daemon {
  const host = daemon(undefined, { vault: "ready" });
  open.push(host);
  return host;
}

const body = (response: Response) => response.json() as Promise<never>;

type Outcome = {
  id: string;
  outcome: string;
  record?: string;
  error?: { code: string };
};

type Answer = { batch: string; values: Outcome[] };

async function template(
  host: Daemon,
  triggerTag: string | null = "route/research",
): Promise<string> {
  const destination = await send(host.app, "/v1/destinations", {
    name: "Vault",
    kind: "filesystem",
    settings: { root: host.vaultRoot },
  });
  const made = await send(host.app, "/v1/templates", {
    name: "Research links",
    destination: ((await body(destination)) as { id: string }).id,
    capability: "create-or-append",
    arguments: { path: "research/{{captured_at}}.md" },
    ...(triggerTag === null ? {} : { triggerTag }),
  });
  if (made.status !== 201) throw new Error(await made.text());
  return ((await body(made)) as { id: string }).id;
}

const RESEARCH = "route/research";
const TAGGING = { kind: "tag", tag: RESEARCH };

async function batch(
  host: Daemon,
  items: readonly string[],
  action: Record<string, unknown>,
  id = "batch-1",
): Promise<Answer> {
  const response = await send(host.app, "/v1/batches", {
    batch: id,
    items,
    action,
  });
  expect(response.status).toBe(200);
  return body(response);
}

describe("a batch applying a template", () => {
  it("reserves each item and answers the record it holds", async () => {
    const host = serving();
    await template(host);
    const [first, second] = await captureMany(host.app, 2);

    const answer = await batch(host, [first!, second!], TAGGING);

    expect(answer.batch).toBe("batch-1");
    expect(answer.values.map((one) => [one.id, one.outcome])).toEqual([
      [first, "reserved"],
      [second, "reserved"],
    ]);
    for (const one of answer.values) expect(one.record).toEqual(any());
  });

  it("answers each item on its own, landing some and refusing others", async () => {
    const host = serving();
    await template(host);
    const [first] = await captureMany(host.app, 1);

    const answer = await batch(host, [first!, "nobody"], TAGGING);

    expect(answer.values).toMatchObject([
      { id: first, outcome: "reserved" },
      { id: "nobody", outcome: "refused", error: { code: "no-such-item" } },
    ]);
  });

  it("reads the log by batch, and carries the batch into next", async () => {
    const host = serving();
    const [first, second, third] = await captureMany(host.app, 3);
    const READING = { kind: "tag", tag: "reading" };

    await batch(host, [first!, second!], READING, "batch-7");
    await batch(host, [third!], READING, "batch-8");
    await send(host.app, `/v1/items/${first}/tag`, { tag: "loose" });

    type Read = {
      values: { subject: string; batch?: string }[];
      next?: string;
    };
    const page = (await body(
      await host.app.request("/v1/actions?batch=batch-7&limit=1"),
    )) as Read;
    const rest = (await body(await host.app.request(page.next ?? ""))) as Read;

    expect(
      new URL(page.next ?? "", "http://localhost").searchParams.get("batch"),
    ).toBe("batch-7");
    expect(
      [...page.values, ...rest.values].map((one) => [one.subject, one.batch]),
    ).toEqual([
      [second, "batch-7"],
      [first, "batch-7"],
    ]);
    expect(rest.next).toBeUndefined();

    const narrowed = (await body(
      await host.app.request(
        `/v1/actions?batch=batch-7&item=${first}&kind=tagged`,
      ),
    )) as Read;
    expect(narrowed.values.map((one) => one.subject)).toEqual([first]);
  });

  it("refuses a batch over the limit before touching anything", async () => {
    const host = serving();
    const items = Array.from({ length: MAX_BATCH + 1 }, (_, n) => `item-${n}`);

    const response = await send(host.app, "/v1/batches", {
      batch: "batch-1",
      items,
      action: { kind: "archive" },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "limit-too-large", max: MAX_BATCH },
    });
  });

  it("counts an id named twice once against the limit", async () => {
    const host = serving();
    const items = Array.from({ length: MAX_BATCH }, (_, n) => `item-${n}`);

    const answer = await batch(host, [...items, items[0]!], {
      kind: "archive",
    });

    expect(answer.values).toHaveLength(MAX_BATCH);
  });
});

describe("a batch tagging", () => {
  it("tags each item, and skips one that already carries the tag", async () => {
    const host = serving();
    const [first, second] = await captureMany(host.app, 2);
    await send(host.app, `/v1/items/${first}/tag`, { tag: "reading" });

    const answer = await batch(host, [first!, second!], {
      kind: "tag",
      tag: "reading",
    });

    expect(answer.values.map((one) => [one.id, one.outcome])).toEqual([
      [first, "skipped"],
      [second, "tagged"],
    ]);
  });

  it("takes a tag off each item that carries it", async () => {
    const host = serving();
    const [first, second] = await captureMany(host.app, 2);
    await send(host.app, `/v1/items/${first}/tag`, { tag: "reading" });

    const answer = await batch(host, [first!, second!], {
      kind: "untag",
      tag: "reading",
    });

    expect(answer.values.map((one) => [one.id, one.outcome])).toEqual([
      [first, "untagged"],
      [second, "skipped"],
    ]);
  });
});

describe("a batch archiving", () => {
  it("archives each item with the reason given", async () => {
    const host = serving();
    const [first, second] = await captureMany(host.app, 2);

    const answer = await batch(host, [first!, second!], {
      kind: "archive",
      reason: "noise",
    });

    expect(answer.values).toMatchObject([
      {
        id: first,
        outcome: "archived",
        item: { archived: { reason: "noise" } },
      },
      { id: second, outcome: "archived" },
    ]);
  });

  it("unarchives, and skips an item that was not archived", async () => {
    const host = serving();
    const [first, second] = await captureMany(host.app, 2);
    await send(host.app, `/v1/items/${first}/archive`);

    const answer = await batch(host, [first!, second!], { kind: "unarchive" });

    expect(answer.values.map((one) => [one.id, one.outcome])).toEqual([
      [first, "unarchived"],
      [second, "skipped"],
    ]);
  });
});

describe("cancelling many deliveries", () => {
  it("cancels each record and gives every trigger tag back", async () => {
    const host = serving();
    await template(host);
    const [first, second] = await captureMany(host.app, 2);
    const records = (await batch(host, [first!, second!], TAGGING)).values
      .map((one) => one.record)
      .filter((record) => record !== undefined);

    const response = await send(host.app, "/v1/routing/cancel", { records });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      values: [
        {
          record: records[0],
          outcome: "cancelled",
          item: { id: first, tags: [] },
        },
        {
          record: records[1],
          outcome: "cancelled",
          item: { id: second, tags: [] },
        },
      ],
    });
  });

  it("answers a record it could not cancel on its own", async () => {
    const host = serving();

    const response = await send(host.app, "/v1/routing/cancel", {
      records: ["nobody"],
    });

    expect(await body(response)).toMatchObject({
      values: [
        {
          record: "nobody",
          outcome: "refused",
          error: { code: "no-such-record" },
        },
      ],
    });
  });
});

function any() {
  return expect.any(String) as unknown;
}

describe("a batch marking Manual", () => {
  async function vault(host: Daemon): Promise<string> {
    const made = await send(host.app, "/v1/destinations", {
      name: "Vault",
      kind: "filesystem",
      settings: { root: host.vaultRoot },
    });
    return ((await body(made)) as { id: string }).id;
  }

  it("marks every item with one place and note, answering each record", async () => {
    const host = serving();
    const destination = await vault(host);
    const [one = "", two = ""] = await captureMany(host.app, 2);

    const answer = await batch(host, [one, two], {
      kind: "mark",
      place: { destination },
      note: "both",
    });

    expect(answer.values.map((each) => each.outcome)).toEqual([
      "manual",
      "manual",
    ]);
    const records = (await body(
      await host.app.request(`/v1/items/${one}/routing`),
    )) as { values: { id: string; target: unknown }[] };
    expect(records.values).toEqual([
      expect.objectContaining({
        id: answer.values[0]?.record,
        target: { kind: "user", place: { destination }, note: "both" },
      }),
    ]);
  });

  it("refuses each item where the place names no destination", async () => {
    const host = serving();
    const [one = ""] = await captureMany(host.app, 1);

    const answer = await batch(host, [one], {
      kind: "mark",
      place: { destination: "nowhere" },
    });

    expect(answer.values).toEqual([
      {
        id: one,
        outcome: "refused",
        error: expect.objectContaining({ code: "unknown-destination" }),
      },
    ]);
  });
});
