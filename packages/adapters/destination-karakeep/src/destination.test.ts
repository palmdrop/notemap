import {
  NotOffered,
  Rejected,
  Unusable,
  type DeliveredOutput,
  type DeliveryOutcome,
  type DestinationKindAdapter,
} from "@notemap/core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { karakeepRenderers, SEAM } from "./bookmarks";
import { createKarakeepDestination } from "./destination";
import {
  deliveredAsset,
  delivery,
  destinationRow,
  resolverFor,
  startKarakeepServer,
  type KarakeepServer,
} from "./testing";

let server: KarakeepServer;

beforeEach(async () => {
  server = await startKarakeepServer();
});

afterEach(async () => {
  await server.close();
});

function adapter(): DestinationKindAdapter {
  return createKarakeepDestination({
    renderers: karakeepRenderers(),
    credentials: resolverFor(server),
  });
}

const row = () => destinationRow();
const deliver = (each = delivery()) => adapter().deliver(row(), each);

async function textOf(output: DeliveredOutput | undefined): Promise<string> {
  const content = output?.content;
  if (content === undefined) throw new Error("it answered no content");
  const chunks: Uint8Array[] = [];
  for await (const chunk of await content.open()) chunks.push(chunk);
  return chunks.map((chunk) => new TextDecoder().decode(chunk)).join("");
}

function delivered(outcome: DeliveryOutcome) {
  if (outcome.kind !== "delivered") {
    throw new Error(`not delivered: ${JSON.stringify(outcome)}`);
  }
  return outcome;
}

const LINK = "https://example.com/a";

describe("what it says it can do", () => {
  it("declares create and place-assets, over the types it has a bookmark form for", async () => {
    const described = await adapter().describe(row());

    expect(described.capabilities.map((each) => each.name)).toEqual([
      "create",
      "place-assets",
    ]);
    expect(described.capabilities[1]?.argumentsSchema).toHaveProperty(
      "x-notemap-carries",
      "assets",
    );
    expect(described.capabilities[0]?.argumentsSchema).not.toHaveProperty(
      "x-notemap-carries",
    );
    expect(described.capabilities[0]?.accepts).toEqual(["note"]);
  });

  it("says its list may be browsed, holds only lists that exist, and may be left out", async () => {
    const schema = (await adapter().describe(row())).capabilities[0]
      ?.argumentsSchema as Record<string, unknown>;
    const list = (schema["properties"] as Record<string, object>)["list"];

    expect(list).toHaveProperty("x-notemap-candidates", true);
    expect(list).toHaveProperty("x-notemap-offered-only", true);
    expect(schema).not.toHaveProperty("required");
  });

  it("touches the network for nothing", async () => {
    await adapter().describe(row());
    expect(server.requests()).toEqual([]);
  });

  it("refuses to describe settings it cannot read", async () => {
    await expect(
      adapter().describe({ ...row(), settings: {} }),
    ).rejects.toThrow(/no readable karakeep settings/);
  });

  it("accepts nothing it has no renderer for", async () => {
    const bare = createKarakeepDestination({
      renderers: {},
      credentials: resolverFor(server),
    });
    expect((await bare.describe(row())).capabilities[0]?.accepts).toEqual([]);
  });

  it("offers no accounts where the host names none", () => {
    expect(adapter().settingsSchema["properties"]).not.toHaveProperty(
      "account.examples",
    );
  });

  it("offers the accounts the host holds at the moment it is asked", () => {
    const names = ["home"];
    const live = createKarakeepDestination({
      renderers: karakeepRenderers(),
      credentials: resolverFor(server),
      accounts: () => names,
    });
    names.push("work");
    expect(live.settingsSchema["properties"]).toHaveProperty(
      "account.examples",
      ["home", "work"],
    );
  });
});

describe("a link nobody kept", () => {
  it("is made, with the rest of the capture as its note", async () => {
    const outcome = delivered(
      await deliver(delivery({ text: `${LINK}\n\nwhy it matters` })),
    );
    const [made] = server.bookmarks();

    expect(made).toMatchObject({
      type: "link",
      url: LINK,
      note: "why it matters",
    });
    expect(outcome.pointer).toBe(made?.id);
    expect(outcome.url).toBe(
      `${server.url}/dashboard/preview/${made?.id ?? ""}`,
    );
    expect(await textOf(outcome.output)).toBe(`${LINK}\n\nwhy it matters\n`);
    expect(outcome.output?.note).toBeUndefined();
  });

  it("is looked up before it is made", async () => {
    const outcome = delivered(await deliver(delivery({ text: LINK })));
    expect(await textOf(outcome.output)).toBe(`${LINK}\n`);

    expect(server.requests()).toEqual([
      "GET /bookmarks/check-url",
      "POST /bookmarks",
    ]);
    expect(server.bookmarks()[0]?.note).toBeNull();
  });
});

describe("a link Karakeep already keeps", () => {
  const kept = () =>
    server.keeps({
      url: LINK,
      note: "what I thought then",
      archived: true,
      createdAt: "2025-06-01T00:00:00.000Z",
    });

  it("has the words added below its note, and nothing else of it touched", async () => {
    const id = kept();
    const outcome = delivered(
      await deliver(delivery({ text: `${LINK}\n\nwhat I think now` })),
    );
    const [held] = server.bookmarks();

    expect(server.bookmarks()).toHaveLength(1);
    expect(outcome.pointer).toBe(id);
    expect(held).toMatchObject({
      note: `what I thought then\n\n${SEAM}\n\nwhat I think now`,
      archived: true,
      createdAt: "2025-06-01T00:00:00.000Z",
    });
    expect(outcome.output?.note).toMatch(/already keeping this link/);
  });

  /** The resave is what the lookup exists to avoid. */
  it("is never posted again", async () => {
    kept();
    await deliver(delivery({ text: `${LINK}\n\nwhat I think now` }));

    expect(server.requests()).not.toContain("POST /bookmarks");
  });

  it("is found as Karakeep normalises a link", async () => {
    const id = kept();
    const outcome = delivered(
      await deliver(delivery({ text: `${LINK}/#section` })),
    );

    expect(outcome.pointer).toBe(id);
    expect(server.bookmarks()).toHaveLength(1);
  });

  it("is left alone where the capture is the link and nothing more", async () => {
    kept();
    const outcome = delivered(await deliver(delivery({ text: LINK })));

    expect(server.requests()).not.toContain("PATCH /bookmarks/bookmark-1");
    expect(server.bookmarks()[0]?.note).toBe("what I thought then");
    expect(outcome.output?.note).toMatch(/left as it was/);
  });

  it("is given a note where it had none", async () => {
    server.keeps({ url: LINK });
    await deliver(delivery({ text: `${LINK}\n\nnew` }));

    expect(server.bookmarks()[0]?.note).toBe("new");
  });

  it("is unreachable where it went between the lookup and the read", async () => {
    kept();
    server.answerOnce("GET /bookmarks/bookmark-1", 404, "Bookmark not found");

    expect((await deliver(delivery({ text: `${LINK}\n\nx` }))).kind).toBe(
      "unreachable",
    );
  });
});

describe("a retry", () => {
  it("after a create whose answer was lost, lands on the bookmark it made", async () => {
    server.losesAnswerOnce("POST /bookmarks");
    const capture = delivery({ text: `${LINK}\n\nonce` });

    expect((await deliver(capture)).kind).toBe("unreachable");
    delivered(await deliver(capture));

    expect(server.bookmarks()).toHaveLength(1);
    expect(server.bookmarks()[0]?.note).toBe("once");
  });

  it("after an append whose answer was lost, does not append again", async () => {
    const id = server.keeps({ url: LINK, note: "mine" });
    server.losesAnswerOnce(`PATCH /bookmarks/${id}`);
    const capture = delivery({ text: `${LINK}\n\nonce` });

    expect((await deliver(capture)).kind).toBe("unreachable");
    const outcome = delivered(await deliver(capture));

    expect(server.bookmarks()[0]?.note).toBe(`mine\n\n${SEAM}\n\nonce`);
    expect(outcome.output?.note).toMatch(/already held these words/);
  });
});

describe("text", () => {
  it("is a text bookmark of the whole capture", async () => {
    const outcome = delivered(
      await deliver(
        delivery({ text: "a thought about https://example.com/b" }),
      ),
    );

    expect(server.bookmarks()[0]).toMatchObject({
      type: "text",
      text: "a thought about https://example.com/b",
    });
    expect(server.requests()).toEqual(["POST /bookmarks"]);
    expect(await textOf(outcome.output)).toBe(
      "a thought about https://example.com/b\n",
    );
  });
});

describe("a capture of several links and files", () => {
  const PNG = deliveredAsset("a", "photo.png", "image/png", "png bytes");
  const PDF = deliveredAsset("b", "paper.pdf", "application/pdf", "%PDF");
  const ZIP = deliveredAsset("c", "archive.zip", "application/zip");

  it("is a bookmark per link and per file, in order, each listed and tagged", async () => {
    server.holds([{ id: "reading", name: "Reading" }]);
    const outcome = delivered(
      await deliver(
        delivery({
          text: "two reads\nhttps://a.test/1\nfirst\nhttps://a.test/2",
          assets: [PNG, PDF, ZIP],
          arguments: { list: "reading" },
          tags: ["later"],
        }),
      ),
    );
    const made = server.bookmarks();

    expect(
      made.map((each) => [
        each.type,
        each.url ?? each.asset?.fileName,
        each.note,
      ]),
    ).toEqual([
      ["link", "https://a.test/1", "two reads\n\nfirst"],
      ["link", "https://a.test/2", null],
      ["asset", "photo.png", null],
      ["asset", "paper.pdf", null],
    ]);
    expect(made.map((each) => each.asset?.assetType)).toEqual([
      undefined,
      undefined,
      "image",
      "pdf",
    ]);
    expect(made[2]?.asset).toMatchObject({
      contentType: "image/png",
      content: "png bytes",
    });
    expect(made.every((each) => each.lists.includes("reading"))).toBe(true);
    expect(made.every((each) => each.tags.includes("later"))).toBe(true);

    expect(outcome.pointer).toBe(made[0]?.id);
    expect(outcome.url).toBe(
      `${server.url}/dashboard/preview/${made[0]?.id ?? ""}`,
    );
    expect(outcome.pointers).toEqual(made.map((each) => each.id));
    expect(await textOf(outcome.output)).toBe(
      "https://a.test/1\n\ntwo reads\n\nfirst\n\nhttps://a.test/2\n\nphoto.png\n\npaper.pdf\n",
    );
    expect(outcome.output?.note).toBe(
      "archive.zip left out: Karakeep keeps images and PDFs as files",
    );
  });

  it("gives the words to the first file where there is no link", async () => {
    delivered(await deliver(delivery({ text: "mum, 1994", assets: [PNG] })));
    expect(server.bookmarks()[0]).toMatchObject({
      type: "asset",
      note: "mum, 1994",
    });
  });

  it("names which link a note is about, where there are several", async () => {
    server.keeps({ url: "https://a.test/2", note: "mine" });
    const outcome = delivered(
      await deliver(
        delivery({ text: "https://a.test/1\nhttps://a.test/2\nnew" }),
      ),
    );
    expect(outcome.output?.note).toBe(
      "https://a.test/2: added below the note of a bookmark already keeping this link",
    );
  });

  it("is delivered, saying what did not go, where a later bookmark is refused", async () => {
    server.answerOnce("POST /assets", 413, { error: "Asset is too big" });
    const outcome = delivered(
      await deliver(delivery({ text: "https://a.test/1", assets: [PNG] })),
    );

    expect(server.bookmarks()).toHaveLength(1);
    expect(outcome.pointer).toBe(server.bookmarks()[0]?.id);
    expect(outcome).not.toHaveProperty("pointers");
    expect(outcome.output?.note).toBe(
      "1 of 2 bookmarks went; photo.png did not: Karakeep answered 413 to POST /assets: Asset is too big",
    );
  });

  it("is rejected where the first is refused, nothing having gone", async () => {
    server.answerOnce("POST /assets", 400, { error: "Unsupported asset type" });
    expect(await deliver(delivery({ text: "", assets: [PNG] }))).toMatchObject({
      kind: "rejected",
    });
  });

  /** The link is found again; only the file is made twice. */
  it("is unreachable where a later bookmark could not be reached, and a retry makes only the file again", async () => {
    server.answerOnce("POST /assets", 503);
    const capture = delivery({ text: "https://a.test/1\nwhy", assets: [PNG] });

    expect((await deliver(capture)).kind).toBe("unreachable");
    delivered(await deliver(capture));

    expect(server.bookmarks().map((each) => each.type)).toEqual([
      "link",
      "asset",
    ]);
    expect(server.bookmarks()[0]?.note).toBe("why");
  });

  it("is unreachable where an upload answers no id", async () => {
    server.answerOnce("POST /assets", 200, {});
    expect(await deliver(delivery({ text: "", assets: [PNG] }))).toMatchObject({
      kind: "unreachable",
      detail: "Karakeep answered no asset id",
    });
  });
});

describe("the attachments alone", () => {
  const PNG = deliveredAsset("a", "photo.png", "image/png");
  const ZIP = deliveredAsset("c", "archive.zip", "application/zip");

  it("are a file bookmark each, wordless, the links left behind", async () => {
    const outcome = delivered(
      await deliver(
        delivery({
          capability: "place-assets",
          text: "https://a.test/1\nwhy",
          assets: [PNG, ZIP],
          artifacts: 1,
        }),
      ),
    );

    expect(server.bookmarks()).toEqual([
      expect.objectContaining({ type: "asset", note: null }),
    ]);
    expect(server.requests()).not.toContain("GET /bookmarks/check-url");
    expect(outcome.output?.note).toBe(
      "archive.zip left out: Karakeep keeps images and PDFs as files",
    );
  });

  it("are refused where none can be held", async () => {
    expect(
      await deliver(delivery({ capability: "place-assets", assets: [ZIP] })),
    ).toMatchObject({ kind: "rejected" });
    expect(server.requests()).toEqual([]);
  });

  it("are browsed for a list as create is", async () => {
    server.holds([{ id: "r", name: "Reading" }]);
    expect(
      await adapter().candidates?.(row(), {
        capability: "place-assets",
        field: "list",
      } as never),
    ).toMatchObject({ entries: [{ label: "Reading", value: "r" }] });
  });
});

describe("a list and tags", () => {
  beforeEach(() => {
    server.holds([{ id: "reading", name: "Reading" }]);
  });

  it("adds the bookmark to the list named", async () => {
    delivered(
      await deliver(delivery({ text: LINK, arguments: { list: "reading" } })),
    );
    expect(server.bookmarks()[0]?.lists).toEqual(["reading"]);
  });

  it("adds a bookmark already kept to the list as well", async () => {
    server.keeps({ url: LINK });
    delivered(
      await deliver(delivery({ text: LINK, arguments: { list: "reading" } })),
    );
    expect(server.bookmarks()[0]?.lists).toEqual(["reading"]);
  });

  it("tags it with the capture's tags and not the trigger tags", async () => {
    delivered(
      await deliver(
        delivery({ text: LINK, tags: ["reading", "route/keep", "later"] }),
      ),
    );
    expect(server.bookmarks()[0]?.tags).toEqual(["reading", "later"]);
  });

  it("asks for no tags where there are none", async () => {
    await deliver(delivery({ text: LINK }));
    expect(server.requests().some((each) => each.endsWith("/tags"))).toBe(
      false,
    );
  });

  /**
   * The bookmark is there: `rejected` would claim nothing was delivered and be
   * abandoned at once, leaving it with no record naming it.
   */
  it("is delivered, saying so, where the list refused it after the bookmark landed", async () => {
    server.holds([{ id: "saved", name: "Saved", type: "smart" }]);
    const outcome = delivered(
      await deliver(delivery({ text: LINK, arguments: { list: "saved" } })),
    );

    expect(server.bookmarks()).toHaveLength(1);
    expect(outcome.output?.note).toMatch(
      /not added to the list: .*Smart lists cannot be added to/,
    );
  });

  it("says a list that is gone is most likely deleted", async () => {
    const outcome = delivered(
      await deliver(delivery({ text: LINK, arguments: { list: "gone" } })),
    );
    expect(outcome.output?.note).toBe(
      "not added to the list: Karakeep answered 404 to PUT /lists/gone/bookmarks/bookmark-1 — most often a list that was deleted: List not found",
    );
  });

  it("is delivered, saying so, where tagging was refused", async () => {
    server.answerOnce("POST /bookmarks/bookmark-1/tags", 400, "no");
    const outcome = delivered(
      await deliver(delivery({ text: LINK, tags: ["reading"] })),
    );
    expect(outcome.output?.note).toMatch(/not tagged/);
  });

  it("is unreachable where the list could not be reached, and a retry finds the same bookmark", async () => {
    server.answerOnce("PUT /lists/reading/bookmarks/bookmark-1", 503);
    const capture = delivery({ text: LINK, arguments: { list: "reading" } });

    expect((await deliver(capture)).kind).toBe("unreachable");
    delivered(await deliver(capture));
    expect(server.bookmarks()).toHaveLength(1);
    expect(server.bookmarks()[0]?.lists).toEqual(["reading"]);
  });

  it("is unreachable where tagging could not be reached", async () => {
    server.answerOnce("POST /bookmarks/bookmark-1/tags", 500);
    expect(
      (await deliver(delivery({ text: LINK, tags: ["reading"] }))).kind,
    ).toBe("unreachable");
  });
});

describe("what it refuses", () => {
  it("a capability it does not have", async () => {
    expect(await deliver(delivery({ capability: "append" }))).toMatchObject({
      kind: "rejected",
      detail: "no capability named append",
    });
  });

  it("arguments it cannot read", async () => {
    expect(await deliver(delivery({ arguments: { list: 3 } }))).toMatchObject({
      kind: "rejected",
    });
  });

  it("settings it cannot read", async () => {
    expect(
      await adapter().deliver({ ...row(), settings: {} }, delivery()),
    ).toMatchObject({
      kind: "rejected",
      detail: "Keep has no readable karakeep settings",
    });
  });

  it("a payload type it has no renderer for", async () => {
    const bare = createKarakeepDestination({
      renderers: {},
      credentials: resolverFor(server),
    });
    expect(await bare.deliver(row(), delivery())).toMatchObject({
      kind: "rejected",
      detail: "nothing turns a note into a bookmark",
    });
  });

  it("a capture with nothing in it", async () => {
    expect((await deliver(delivery({ text: "" }))).kind).toBe("rejected");
    expect(server.requests()).toEqual([]);
  });
});

describe("when Karakeep says no", () => {
  it("is unreachable where the account cannot be resolved", async () => {
    const outcome = await adapter().deliver(
      destinationRow({ account: "nobody" }),
      delivery(),
    );
    expect(outcome).toMatchObject({ kind: "unreachable" });
  });

  /** A key may just have been replaced: a delivery retries, a check does not. */
  it("is unreachable where the key is refused", async () => {
    server.answerOnce("POST /bookmarks", 401, "Unauthorized");
    expect(await deliver()).toMatchObject({
      kind: "unreachable",
      detail: "Karakeep refused the API key: Unauthorized",
    });
  });

  it("is rejected where a scope is missing, and says which it may be", async () => {
    server.answerOnce(
      "POST /bookmarks",
      403,
      "API key is missing required scope: bookmarks:readwrite",
    );
    const outcome = await deliver();
    expect(outcome).toMatchObject({ kind: "rejected" });
    expect(outcome.kind === "rejected" && outcome.detail).toMatch(
      /scope.*missing required scope: bookmarks:readwrite/,
    );
  });

  it("is rejected where the server is too old to look a link up", async () => {
    server.answerOnce("GET /bookmarks/check-url", 404, "Not Found");
    const outcome = await deliver(delivery({ text: LINK }));
    expect(outcome.kind === "rejected" && outcome.detail).toMatch(/too old/);
  });

  it("reads a JSON refusal for its message", async () => {
    server.answerOnce("POST /bookmarks", 400, { message: "too long" });
    expect(await deliver()).toMatchObject({
      kind: "rejected",
      detail: "Karakeep answered 400 to POST /bookmarks: too long",
    });
  });

  it("says no more than the status where nothing was said", async () => {
    server.answerOnce("POST /bookmarks", 500, "");
    expect(await deliver()).toMatchObject({
      detail: "Karakeep answered 500 to POST /bookmarks",
    });
  });

  it("carries only the start of a long refusal", async () => {
    server.answerOnce("POST /bookmarks", 400, `  ${"x".repeat(500)}  `);
    const outcome = await deliver();
    expect(outcome.kind === "rejected" && outcome.detail).toBe(
      `Karakeep answered 400 to POST /bookmarks: ${"x".repeat(200)}`,
    );
  });

  it("reads a refusal whose JSON says nothing as it was sent", async () => {
    server.answerOnce("POST /bookmarks", 400, { message: 3 });
    expect(await deliver()).toMatchObject({
      detail: 'Karakeep answered 400 to POST /bookmarks: {"message":3}',
    });
  });

  it("stops when it is told to", async () => {
    const stop = new AbortController();
    stop.abort();
    const outcome = await adapter().deliver(
      row(),
      delivery({ text: LINK }),
      stop.signal,
    );
    expect(outcome.kind).toBe("unreachable");
    expect(server.requests()).toEqual([]);
  });

  it.each([408, 429, 500, 503])("is unreachable on %i", async (status) => {
    server.answerOnce("POST /bookmarks", status);
    expect((await deliver()).kind).toBe("unreachable");
  });

  it("never follows a redirect with the key", async () => {
    server.answerOnce("POST /bookmarks", 302);
    const outcome = await deliver();
    expect(outcome.kind === "unreachable" && outcome.detail).toMatch(
      /a key is never carried/,
    );
  });

  it("is unreachable where what it answers is not JSON", async () => {
    server.answerOnce("POST /bookmarks", 201, "made it");
    expect(await deliver()).toMatchObject({
      kind: "unreachable",
      detail: "Karakeep answered something that is not JSON",
    });
  });

  it("is unreachable where it answers no bookmark id", async () => {
    server.answerOnce("POST /bookmarks", 201, { nope: true });
    expect(await deliver()).toMatchObject({
      kind: "unreachable",
      detail: "Karakeep answered no bookmark id",
    });
  });

  it("is unreachable where nothing answers at all", async () => {
    await server.close();
    expect((await deliver()).kind).toBe("unreachable");
    server = await startKarakeepServer();
  });
});

describe("a preview", () => {
  it("shows a new bookmark, and reaches nothing", async () => {
    const output = await adapter().preview?.(
      row(),
      delivery({ text: `${LINK}\n\nwhy`, artifacts: 1 }),
    );

    expect(await textOf(output)).toBe(`${LINK}\n\nwhy\n`);
    expect(output?.note).toBe("artifacts are left out");
    expect(server.requests()).toEqual([]);
  });

  it("refuses what a delivery would", async () => {
    await expect(
      adapter().preview?.(row(), delivery({ text: "" })),
    ).rejects.toBeInstanceOf(Rejected);
  });
});

describe("browsing for a list", () => {
  const browse = (field = "list") =>
    adapter().candidates?.(row(), { capability: "create", field } as never);

  it("answers every list a bookmark can go in, by its path, valued by ID", async () => {
    server.holds([
      { id: "r", name: "Reading" },
      { id: "p", name: "Papers", parentId: "r" },
      { id: "s", name: "Starred", type: "smart" },
      { id: "v", name: "Theirs", userRole: "viewer" },
      { id: "o", name: "Open", userRole: "public" },
      { id: "e", name: "Shared", userRole: "editor" },
    ]);

    expect(await browse()).toEqual({
      entries: [
        { label: "Reading", value: "r" },
        { label: "Reading / Papers", value: "p" },
        { label: "Shared", value: "e" },
      ],
      truncated: false,
    });
  });

  it("stops at a parent it cannot see, or one it has passed", async () => {
    server.holds([
      { id: "a", name: "A", parentId: "gone" },
      { id: "b", name: "B", parentId: "c" },
      { id: "c", name: "C", parentId: "b" },
      { id: "x", name: "X", parentId: "b" },
    ]);

    expect((await browse())?.entries.map((each) => each.label)).toEqual([
      "A",
      "B / C",
      "C / B",
      "C / B / X",
    ]);
  });

  it("passes over a list it cannot read", async () => {
    server.answerOnce("GET /lists", 200, {
      lists: [{ id: "r", name: "Reading" }, { id: "n" }, { name: "N" }],
    });
    expect((await browse())?.entries).toEqual([
      { label: "Reading", value: "r" },
    ]);
  });

  it("offers nothing for another field or capability", async () => {
    await expect(browse("channel")).rejects.toBeInstanceOf(NotOffered);
    await expect(
      adapter().candidates?.(row(), {
        capability: "append",
        field: "list",
      } as never),
    ).rejects.toBeInstanceOf(NotOffered);
  });

  it("cannot browse settings it cannot read", async () => {
    await expect(
      adapter().candidates?.({ ...row(), settings: {} }, {
        capability: "create",
        field: "list",
      } as never),
    ).rejects.toThrow(/no readable karakeep settings/);
  });

  it("names a list by its path", async () => {
    server.holds([
      { id: "r", name: "Reading" },
      { id: "p", name: "Papers", parentId: "r" },
    ]);
    const naming = (value: string) =>
      adapter().naming?.(row(), {
        capability: "create",
        field: "list",
        value,
      } as never);

    expect(await naming("p")).toEqual({
      entry: { label: "Reading / Papers", value: "p" },
    });
    expect(await naming("gone")).toEqual({});
    const asked = server.requests().length;
    expect(await naming("")).toEqual({});
    expect(server.requests()).toHaveLength(asked);
  });

  it("names nothing for another field", async () => {
    await expect(
      adapter().naming?.(row(), {
        capability: "create",
        field: "channel",
        value: "x",
      } as never),
    ).rejects.toBeInstanceOf(NotOffered);
  });
});

describe("a check", () => {
  const probe = (destination = row()) => adapter().probe?.(destination);

  it("cannot be made of settings it cannot read", async () => {
    await expect(probe({ ...row(), settings: {} })).rejects.toThrow(
      /no readable karakeep settings/,
    );
  });

  it("is not refused where the key names nobody", async () => {
    server.answerOnce("GET /users/me", 200, {});
    await expect(probe()).rejects.toThrow(
      "Karakeep answered no user for this key",
    );
  });

  it("asks who the key is and what lists there are", async () => {
    await probe();
    expect(server.requests()).toEqual(["GET /users/me", "GET /lists"]);
  });

  it("is rejected where the key is refused", async () => {
    server.answerOnce("GET /users/me", 401);
    await expect(probe()).rejects.toBeInstanceOf(Rejected);
  });

  it("is rejected where the lists scope is missing", async () => {
    server.answerOnce("GET /lists", 403, "missing scope: lists:read");
    await expect(probe()).rejects.toBeInstanceOf(Rejected);
  });

  it("is unusable where the account cannot be resolved", async () => {
    await expect(
      probe(destinationRow({ account: "nobody" })),
    ).rejects.toBeInstanceOf(Unusable);
  });

  it("passes on a server that cannot be reached as it is", async () => {
    server.answerOnce("GET /users/me", 503);
    await expect(probe()).rejects.not.toBeInstanceOf(Rejected);
  });
});

describe("looking for a delivery", () => {
  const locate = (args: object, pointer?: string) =>
    adapter().locate?.(row(), {
      capability: "create",
      arguments: args,
      ...(pointer === undefined ? {} : { pointer }),
    } as never);

  it("finds the bookmark, or its absence", async () => {
    const id = server.keeps({ url: LINK });
    expect(await locate({}, id)).toEqual({ kind: "present", found: 1, of: 1 });
    server.remove(id);
    expect(await locate({}, id)).toEqual({ kind: "absent" });
  });

  it("counts being in the list, where one was named", async () => {
    server.holds([{ id: "reading", name: "Reading" }]);
    const id = server.keeps({ url: LINK, lists: ["reading"] });
    const out = server.keeps({ url: "https://example.com/b" });

    expect(await locate({ list: "reading" }, id)).toMatchObject({
      kind: "present",
    });
    expect(await locate({ list: "reading" }, out)).toEqual({ kind: "absent" });
    server.remove(id);
    expect(await locate({ list: "reading" }, id)).toEqual({ kind: "absent" });
  });

  it("counts each bookmark of a record naming several", async () => {
    const one = server.keeps({ url: LINK });
    const two = server.keeps({ url: "https://example.com/b" });
    const request = (pointers: string[]) =>
      adapter().locate?.(row(), {
        capability: "create",
        arguments: {},
        pointer: one,
        pointers,
      } as never);

    expect(await request([one, two])).toEqual({
      kind: "present",
      found: 2,
      of: 2,
    });
    server.remove(two);
    expect(await request([one, two])).toEqual({
      kind: "present",
      found: 1,
      of: 2,
    });
  });

  it("knows nothing of a record that names no bookmark", async () => {
    expect(await locate({})).toEqual({ kind: "unknown" });
    expect(await locate({}, "")).toEqual({ kind: "unknown" });
    expect(server.requests()).toEqual([]);
  });

  it("asks after the bookmark alone where the list cannot be read", async () => {
    const id = server.keeps({ url: LINK });
    expect(await locate({ list: 3 }, id)).toMatchObject({ kind: "present" });
  });

  it("cannot look with settings it cannot read", async () => {
    await expect(
      adapter().locate?.({ ...row(), settings: {} }, {
        capability: "create",
        arguments: {},
        pointer: "b",
      } as never),
    ).rejects.toThrow(/no readable karakeep settings/);
  });
});
