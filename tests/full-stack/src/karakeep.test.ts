import type { Client } from "@notemap/client";
import { describe, expect, it } from "vitest";

import {
  browser,
  daemons,
  karakeepServers,
  NAME,
  PASSWORD,
  shutWorld,
  until,
  WEB,
  type KarakeepServer,
} from "./harness/index.ts";

const daemon = daemons();
const karakeep = karakeepServers();

const account = (server: KarakeepServer) => `
[[accounts]]
kind = "karakeep"
name = "home"
baseUrl = "${server.url}"
secretEnv = "NOTEMAP_FULL_STACK_KARAKEEP_KEY"
`;

async function signedIn(url: string): Promise<Client> {
  const client = browser(url);
  await client.login(NAME, PASSWORD);
  return client;
}

describe("a Karakeep destination", () => {
  it("keeps a link in the list it was routed to, and the record links back to it", async () => {
    const server = await karakeep();
    server.holds([
      { id: "reading", name: "Reading" },
      { id: "papers", name: "Papers", parentId: "reading" },
    ]);
    const running = await daemon(
      await shutWorld({ accounts: account(server) }),
      { NOTEMAP_FULL_STACK_KARAKEEP_KEY: server.key },
    );
    const client = await signedIn(running.url);

    const destination = await client.destinations.create({
      name: "Keep",
      kind: "karakeep",
      settings: { account: "home" },
    });
    const browsed = await client.destinations.candidates(destination.id, {
      capability: "create",
      field: "list",
    });
    expect(
      browsed.kind === "answered" && browsed.entries.map((each) => each.label),
    ).toEqual(["Reading", "Reading / Papers"]);

    const { item: captured } = await client.capture({
      channel: WEB,
      text: "https://example.com/paper\n\nread the second half",
    });
    await client.drain();
    await client.routing.route(captured.id, {
      destination: destination.id,
      capability: "create",
      arguments: { list: "papers" },
    });

    const kept = await until("the bookmark to be kept", () =>
      Promise.resolve(
        server.bookmarks().find((each) => each.lists.includes("papers")),
      ),
    );
    expect(kept).toMatchObject({
      url: "https://example.com/paper",
      note: "read the second half",
    });

    const record = await until("the record to say it landed", async () =>
      (await client.routing.recordsFor(captured.id)).find(
        (each) => each.state === "delivered",
      ),
    );
    expect(record.url).toBe(`${server.url}/dashboard/preview/${kept.id}`);
  });
});
