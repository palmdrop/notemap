import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it } from "vitest";

import { deadline } from "./deadline";
import { credentialed, type Unanswered } from "./request";

class Mine extends Error {
  override readonly cause: unknown;
  constructor(message: string, options?: { cause: unknown }) {
    super(message);
    this.cause = options?.cause;
  }
}

const unanswered: Unanswered = {
  carrying: "key",
  unreachable: (message, options) => new Mine(message, options),
};

type Heard = { readonly path: string; readonly authorization?: string };

let server: Server | undefined;

afterEach(async () => {
  server?.closeAllConnections();
  await new Promise((done) => server?.close(done) ?? done(undefined));
  server = undefined;
});

/** A server on a free port, answering by `answer`, which says nothing where it returns `"hang"`. */
async function serving(
  answer: (path: string) => { status: number; location?: string } | "hang",
): Promise<{ url: string; heard: Heard[] }> {
  const heard: Heard[] = [];
  server = createServer((request, response) => {
    const path = request.url ?? "";
    heard.push({
      path,
      ...(request.headers.authorization === undefined
        ? {}
        : { authorization: request.headers.authorization }),
    });
    request.resume();
    const said = answer(path);
    if (said === "hang") return;
    response.writeHead(
      said.status,
      said.location === undefined ? {} : { location: said.location },
    );
    response.end("body");
  });
  await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${String(port)}`, heard };
}

describe("a credentialed request", () => {
  it("answers whatever status the server gave, for the caller to read", async () => {
    const { url, heard } = await serving(() => ({ status: 404 }));

    const response = await credentialed(
      `${url}/note`,
      { method: "GET", headers: { authorization: "Bearer secret" } },
      unanswered,
    );

    expect(response.status).toBe(404);
    expect(heard).toEqual([{ path: "/note", authorization: "Bearer secret" }]);
  });

  it("refuses a redirect, and never asks where it pointed", async () => {
    const { url, heard } = await serving((path) =>
      path === "/moved"
        ? { status: 301, location: "/elsewhere" }
        : { status: 200 },
    );

    const refused = credentialed(
      `${url}/moved`,
      { method: "PUT", headers: { authorization: "Bearer secret" } },
      unanswered,
    );

    await expect(refused).rejects.toBeInstanceOf(Mine);
    await expect(refused).rejects.toThrow(
      `${url}/moved answered 301 to PUT, and a key is never carried to /elsewhere`,
    );
    expect(heard.map((each) => each.path)).toEqual(["/moved"]);
  });

  it("hands a network failure to the caller's own error, with its cause", async () => {
    const { url } = await serving(() => ({ status: 200 }));
    await new Promise((done) => server?.close(done));

    const failed = await credentialed(
      `${url}/note`,
      { method: "GET", headers: {} },
      unanswered,
    ).catch((cause: unknown) => cause);

    expect(failed).toBeInstanceOf(Mine);
    expect((failed as Mine).message).toMatch(new RegExp(`^GET ${url}/note: `));
    expect((failed as Mine).cause).toBeInstanceOf(Error);
  });

  it("gives up on a server that never answers, once its deadline passes", async () => {
    const { url } = await serving(() => "hang");

    const failed = await credentialed(
      `${url}/note`,
      { method: "GET", headers: {}, signal: deadline(50) },
      unanswered,
    ).catch((cause: unknown) => cause);

    expect(failed).toBeInstanceOf(Mine);
    expect(((failed as Mine).cause as Error).name).toBe("TimeoutError");
  });

  it("streams a body that arrives chunk by chunk", async () => {
    const received: string[] = [];
    server = createServer((request, response) => {
      let text = "";
      request.on("data", (chunk: Buffer) => (text += chunk.toString()));
      request.on("end", () => {
        received.push(text);
        response.writeHead(201).end();
      });
    });
    await new Promise<void>((done) => server?.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;

    async function* chunks() {
      yield new TextEncoder().encode("one ");
      yield new TextEncoder().encode("two");
    }

    const response = await credentialed(
      `http://127.0.0.1:${String(port)}/file`,
      { method: "PUT", headers: {}, body: chunks() },
      unanswered,
    );

    expect(response.status).toBe(201);
    expect(received).toEqual(["one two"]);
  });
});
