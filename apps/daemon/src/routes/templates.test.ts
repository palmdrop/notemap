import { afterEach, describe, expect, it } from "vitest";

import {
  captureMany,
  daemon,
  envelope,
  post,
  send,
  type Daemon,
} from "../testing/fixture";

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

type Declared = {
  id: string;
  name: string;
  destination: string;
  capability: string;
  arguments: Record<string, unknown>;
  asked?: Record<string, { label?: string }>;
  folder: "create" | "require" | "establish";
  triggerTag?: string;
  establishedAt?: string;
};

async function vault(host: Daemon): Promise<string> {
  const response = await send(host.app, "/v1/destinations", {
    name: "Vault",
    kind: "filesystem",
    settings: { root: host.vaultRoot },
  });
  if (response.status !== 201) {
    throw new Error(`no vault: ${await response.text()}`);
  }
  return ((await body(response)) as { id: string }).id;
}

async function create(
  host: Daemon,
  destination: string,
  overrides: Partial<Omit<Declared, "id">> = {},
): Promise<Response> {
  return send(host.app, "/v1/templates", {
    name: overrides.name ?? "Research links",
    destination,
    capability: overrides.capability ?? "create-or-append",
    arguments: overrides.arguments ?? { path: "research/{{captured_at}}.md" },
    ...(overrides.asked === undefined ? {} : { asked: overrides.asked }),
    ...(overrides.folder === undefined ? {} : { folder: overrides.folder }),
    ...(overrides.triggerTag === undefined
      ? {}
      : { triggerTag: overrides.triggerTag }),
  });
}

async function created(
  host: Daemon,
  destination: string,
  overrides: Partial<Omit<Declared, "id">> = {},
): Promise<Declared> {
  const response = await create(host, destination, overrides);
  if (response.status !== 201) {
    throw new Error(`refused: ${await response.text()}`);
  }
  return (await body(response)) as Declared;
}

async function list(host: Daemon): Promise<Declared[]> {
  const answered = (await body(await host.app.request("/v1/templates"))) as {
    values: Declared[];
  };
  return answered.values;
}

describe("the templates a pool holds", () => {
  it("answers what was saved, with its patterns unexpanded", async () => {
    const host = serving();
    const destination = await vault(host);

    const made = await created(host, destination);

    expect(made).toMatchObject({
      name: "Research links",
      destination,
      capability: "create-or-append",
      arguments: { path: "research/{{captured_at}}.md" },
      folder: "create",
    });
    expect(await list(host)).toHaveLength(1);
  });

  it("answers by name when read by name, and refuses a key it does not know", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, { name: "Zed" });
    await created(host, destination, { name: "alpha" });

    const named = (await body(
      await host.app.request("/v1/templates?by=name"),
    )) as { values: Declared[] };
    const refused = await host.app.request("/v1/templates?by=oldest");

    expect(named.values.map((each) => each.name)).toEqual(["alpha", "Zed"]);
    expect(refused.status).toBe(422);
    expect(await body(refused)).toMatchObject({ error: { code: "bad-by" } });
  });

  it("names the template it made in Location", async () => {
    const host = serving();
    const destination = await vault(host);

    const response = await create(host, destination);

    expect(response.status).toBe(201);
    expect(response.headers.get("location")).toMatch(/^\/v1\/templates\/.+/);
  });

  it("refuses a trigger tag outside the reserved namespace", async () => {
    const host = serving();
    const destination = await vault(host);

    const response = await create(host, destination, {
      triggerTag: "research",
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "trigger-tag-unreserved" },
    });
  });

  it("answers 409 where another template already claims the tag", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, { triggerTag: "route/research" });

    const response = await create(host, destination, {
      triggerTag: "route/research",
    });

    expect(response.status).toBe(409);
    expect(await body(response)).toMatchObject({
      error: { code: "trigger-tag-taken" },
    });
  });

  it("refuses a pattern naming a field no item has", async () => {
    const host = serving();
    const destination = await vault(host);

    const response = await create(host, destination, {
      arguments: { path: "research/{{captured}}.md" },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "unknown-pattern-field", field: "captured" },
    });
  });

  it("changes what a person may change, and takes a tag off with null", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, {
      triggerTag: "route/research",
    });

    const response = await host.app.request(`/v1/templates/${made.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name: "Research", triggerTag: null }),
    });

    expect(response.status).toBe(200);
    const edited = (await body(response)) as Declared;
    expect(edited.name).toBe("Research");
    expect(edited.triggerTag).toBeUndefined();
  });

  it("deletes one, answering 204, and 404 for one that is not there", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination);

    const gone = await host.app.request(`/v1/templates/${made.id}`, {
      method: "DELETE",
    });
    const again = await host.app.request(`/v1/templates/${made.id}`, {
      method: "DELETE",
    });

    expect(gone.status).toBe(204);
    expect(again.status).toBe(404);
    expect(await list(host)).toEqual([]);
  });
});

describe("what a template's destination says now", () => {
  it("fits where the vault is there and takes the capability", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination);

    const response = await host.app.request(`/v1/templates/${made.id}/report`);

    expect(response.status).toBe(200);
    expect(await body(response)).toEqual({ kind: "fits" });
  });

  it("says stranded where the destination was deleted under it", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination);
    await host.app.request(`/v1/destinations/${destination}`, {
      method: "DELETE",
    });

    const response = await host.app.request(`/v1/templates/${made.id}/report`);

    expect(await body(response)).toEqual({ kind: "stranded" });
  });

  it("names the folder a required one is missing", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, { folder: "require" });

    const response = await host.app.request(`/v1/templates/${made.id}/report`);

    expect(await body(response)).toEqual({
      kind: "folder-missing",
      folder: "research/",
    });
  });

  it("answers 404 for a template that is not there", async () => {
    const host = serving();

    const response = await host.app.request("/v1/templates/nobody/report");

    expect(response.status).toBe(404);
  });
});

describe("routing an item from a template", () => {
  it("answers what it would route as, expanding the patterns", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination);
    const [item] = await captureMany(host.app, 1);

    const response = await host.app.request(
      `/v1/items/${String(item)}/route/resolve?template=${made.id}`,
    );

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      destination,
      capability: "create-or-append",
      arguments: { path: "research/2026-08-08.md" },
    });
  });

  it("takes a template in place of a destination on the route itself", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/route`, {
      template: made.id,
    });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      state: "pending",
      target: {
        kind: "destination",
        destination,
        arguments: { path: "research/2026-08-08.md" },
      },
      applied: { template: made.id, firedByTag: false },
    });
  });

  it("answers 404 for a template that is not there", async () => {
    const host = serving();
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/route`, {
      template: "tpl-nobody",
    });

    expect(response.status).toBe(404);
    expect(await body(response)).toMatchObject({
      error: { code: "unknown-template" },
    });
  });

  it("still takes a destination, a capability and arguments", async () => {
    const host = serving();
    const destination = await vault(host);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/route`, {
      destination,
      capability: "create",
      arguments: { directory: "inbox", filename: "a-thought.md" },
    });

    expect(response.status).toBe(200);
  });
});

/**
 * The route the outbox drains a tag onto, which is what makes an offline tag
 * fire when it arrives rather than needing anything to sweep for one.
 */
describe("a trigger tag arriving over the wire", () => {
  it("applies its template and answers the item carrying the tag and the reservation", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, { triggerTag: "route/research" });
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/tag`, {
      tag: "route/research",
    });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      tags: [{ name: "route/research" }],
      routing: { records: 1, pending: 1 },
    });

    const records = (await body(
      await host.app.request(`/v1/items/${String(item)}/routing`),
    )) as { values: { state: string; applied?: { firedByTag: boolean } }[] };
    expect(records.values).toMatchObject([
      { state: "pending", applied: { firedByTag: true } },
    ]);
  });

  it("answers a capture arriving with it carrying the reservation", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, { triggerTag: "route/research" });

    const response = await post(
      host.app,
      envelope({ tags: ["route/research"] }),
    );

    expect(response.status).toBe(201);
    expect(await body(response)).toMatchObject({
      item: {
        tags: [{ name: "route/research" }],
        routing: { records: 1, pending: 1 },
      },
    });
  });

  it("is declined where the template cannot route, and the tag does not land", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, {
      triggerTag: "route/research",
      arguments: { nowhere: "at all" },
    });
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/tag`, {
      tag: "route/research",
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "trigger-refused" },
    });

    const read = (await body(
      await host.app.request(`/v1/items/${String(item)}`),
    )) as { tags: { name: string }[] };
    expect(read.tags).toEqual([]);
  });

  it("leaves an ordinary tag alone, however it is namespaced", async () => {
    const host = serving();
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/tag`, {
      tag: "route/nobody-declared-this",
    });

    expect(response.status).toBe(200);
    const records = (await body(
      await host.app.request(`/v1/items/${String(item)}/routing`),
    )) as { values: unknown[] };
    expect(records.values).toEqual([]);
  });
});

describe("a template that asks for an argument, over the wire", () => {
  const TODO = {
    capability: "append",
    arguments: { path: "todo.md", conversion: "task" },
    asked: { heading: { label: "list" } },
    triggerTag: "route/todo",
  };

  async function recordsOf(host: Daemon, item: string) {
    return (
      (await body(await host.app.request(`/v1/items/${item}/routing`))) as {
        values: { target: { arguments: Record<string, unknown> } }[];
      }
    ).values;
  }

  it("saves and answers what it asks for", async () => {
    const host = serving();
    const destination = await vault(host);

    const made = await created(host, destination, TODO);

    expect(made.asked).toEqual({ heading: { label: "list" } });
    expect((await list(host))[0]?.asked).toEqual({
      heading: { label: "list" },
    });
  });

  it("stops asking where an edit sends an empty set", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);

    const response = await host.app.request(`/v1/templates/${made.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ asked: {} }),
    });

    expect(response.status).toBe(200);
    expect(await body(response)).not.toHaveProperty("asked");
  });

  it("refuses asking for the folder mode", async () => {
    const host = serving();
    const destination = await vault(host);

    const response = await create(host, destination, {
      ...TODO,
      asked: { folder: {} },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "asked-invalid" },
    });
  });

  it("files under the value a tag carries", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/tag`, {
      tag: "route/todo",
      arguments: { heading: "Next" },
    });

    expect(response.status).toBe(200);
    expect(await recordsOf(host, String(item))).toMatchObject([
      { target: { arguments: { path: "todo.md", heading: "Next" } } },
    ]);
  });

  it("declines a tag carrying nothing where there is no default", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/tag`, {
      tag: "route/todo",
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "trigger-refused" },
    });
  });

  it("files a capture under the value it carries beside its tags", async () => {
    const host = serving();
    const destination = await vault(host);
    await created(host, destination, TODO);

    const response = await post(host.app, {
      ...envelope({ tags: ["route/todo"] }),
      arguments: { "route/todo": { heading: "Next" } },
    });

    expect(response.status).toBe(201);
    const { item } = (await body(response)) as { item: { id: string } };
    expect(await recordsOf(host, item.id)).toMatchObject([
      { target: { arguments: { heading: "Next" } } },
    ]);
  });

  it("routes from the template with the value, still naming it", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/route`, {
      template: made.id,
      arguments: { heading: "Next" },
    });

    expect(response.status).toBe(200);
    expect(await body(response)).toMatchObject({
      target: { arguments: { heading: "Next" } },
      applied: { template: made.id, firedByTag: false },
    });
  });

  it("refuses a value for a field the template fixes", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(host.app, `/v1/items/${String(item)}/route`, {
      template: made.id,
      arguments: { heading: "Next", path: "elsewhere.md" },
    });

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "argument-not-asked" },
    });
  });

  it("previews with the value it was given", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(
      host.app,
      `/v1/items/${String(item)}/route/preview`,
      { template: made.id, arguments: { heading: "Next" } },
    );

    expect(response.status).toBe(200);
  });

  it("previews with nothing given, as far as it goes", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(
      host.app,
      `/v1/items/${String(item)}/route/preview`,
      { template: made.id },
    );

    expect(response.status).toBe(200);
  });

  it("refuses to preview with a value for a field the template fixes", async () => {
    const host = serving();
    const destination = await vault(host);
    const made = await created(host, destination, TODO);
    const [item] = await captureMany(host.app, 1);

    const response = await send(
      host.app,
      `/v1/items/${String(item)}/route/preview`,
      { template: made.id, arguments: { path: "elsewhere.md" } },
    );

    expect(response.status).toBe(422);
    expect(await body(response)).toMatchObject({
      error: { code: "argument-not-asked" },
    });
  });

  it("refuses to preview from a template that is not there", async () => {
    const host = serving();
    const [item] = await captureMany(host.app, 1);

    const response = await send(
      host.app,
      `/v1/items/${String(item)}/route/preview`,
      { template: "tpl-nobody" },
    );

    expect(response.status).toBe(404);
    expect(await body(response)).toMatchObject({
      error: { code: "unknown-template" },
    });
  });
});
