import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";

import { describe, expect, it } from "vitest";

import { createKarakeep } from "./api";

/** One request, answered with an upload's id, read whole for the test to look at. */
async function receiving(): Promise<{
  readonly url: string;
  readonly got: Promise<{ headers: IncomingMessage["headers"]; body: string }>;
  close(): void;
}> {
  let done: (value: {
    headers: IncomingMessage["headers"];
    body: string;
  }) => void;
  const got = new Promise<{
    headers: IncomingMessage["headers"];
    body: string;
  }>((resolve) => (done = resolve));
  const server = createServer((request, response) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => {
      done({
        headers: request.headers,
        body: Buffer.concat(chunks).toString("latin1"),
      });
      response
        .writeHead(200, { "content-type": "application/json" })
        .end(JSON.stringify({ assetId: "a1", contentType: "image/png" }));
    });
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    got,
    close: () => server.close(),
  };
}

describe("an upload", () => {
  it("is one multipart part, streamed under the length it says", async () => {
    const at = await receiving();
    const keep = createKarakeep({ key: "k", baseUrl: at.url });
    const parts = [Uint8Array.of(0x89, 0x50), Uint8Array.of(0x4e, 0x47)];

    const uploaded = await keep.upload({
      filename: 'a "b"\r\n.png',
      mime: "image/png",
      length: 4,
      bytes: (async function* () {
        yield* parts;
      })(),
    });
    const { headers, body } = await at.got;
    at.close();

    expect(uploaded).toEqual({ id: "a1", contentType: "image/png" });
    expect(headers["transfer-encoding"]).toBeUndefined();
    expect(Number(headers["content-length"])).toBe(
      Buffer.byteLength(body, "latin1"),
    );

    const boundary = /boundary=(\S+)/.exec(headers["content-type"] ?? "")?.[1];
    expect(body).toBe(
      `--${boundary ?? ""}\r\n` +
        'Content-Disposition: form-data; name="file"; filename="a %22b%22%0D%0A.png"\r\n' +
        "Content-Type: image/png\r\n\r\n" +
        "\x89PNG" +
        `\r\n--${boundary ?? ""}--\r\n`,
    );
  });
});
