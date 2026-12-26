import type {
  Duration,
  Item,
  ItemId,
  Page,
  Pool,
  SourceId,
  FeedFilter,
  TagName,
} from "@notemap/core";
import { tagFilter } from "@notemap/core";
import { afterEach, describe, expect, it } from "vitest";

import { envelope, harness, itemRecord, tag, type Harness } from "./fixture";

const ALL: Page = { limit: 50 };
const KIND_QUOTE = tag("kind/quote");
const PERSON = { kind: "person" } as const;

const open: Harness[] = [];

function pool(): Harness {
  const opened = harness();
  open.push(opened);
  return opened;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((it) => it.cleanup()));
});

function succeeded<T>(
  result: { kind: "ok"; value: T } | { kind: "refused"; refusal: unknown },
): T {
  if (result.kind === "refused") {
    throw new Error(`refused: ${JSON.stringify(result.refusal)}`);
  }
  return result.value;
}

async function captured(
  p: Pool,
  overrides: Parameters<typeof envelope>[0] = {},
): Promise<Item> {
  const id = overrides.id ?? "item-0";
  return succeeded(
    await p.capture(envelope({ sourceItemId: id, ...overrides, id })),
  ).item;
}

/** What the mirror is owed, taken rather than read, so the next call answers what came after. */
async function takeMirrorWork(p: Pool): Promise<readonly ItemId[]> {
  const leases = await p.work.claim({
    kinds: ["mirror"],
    limit: 50,
    leaseFor: 60_000 as Duration,
  });
  for (const lease of leases) {
    await p.work.complete(lease.id, { kind: "succeeded" });
  }

  return leases.flatMap((lease) =>
    lease.job.subject.kind === "item" ? [lease.job.subject.item] : [],
  );
}

const names = (item: Item) => item.tags.map((held) => held.name);

describe("tagging", () => {
  it("records the tag with the agent that added it and the time", async () => {
    const opened = pool();
    const { pool: p } = opened;
    const item = await captured(p);
    opened.clock.set("2026-08-06T10:00:00.000Z");

    const tagged = succeeded(
      await p.items.tag(item.id, KIND_QUOTE, {
        kind: "provider",
        provider: "tagger" as never,
      }),
    ).item;

    expect(tagged.tags).toEqual([
      {
        name: KIND_QUOTE,
        by: { kind: "provider", provider: "tagger" },
        addedAt: "2026-08-06T10:00:00.000Z",
      },
    ]);
    expect((await p.items.get(item.id))?.tags).toEqual(tagged.tags);
  });

  it("leaves the item in the queue, at its unchanged place", async () => {
    const { pool: p } = pool();
    const first = await captured(p);
    const second = await captured(p, {
      id: "item-1",
      capturedAt: "2026-08-06T09:01:00.000Z",
    });

    await p.items.tag(first.id, KIND_QUOTE, { kind: "person" });

    const queued = (await p.views.queue(ALL)).values.map((each) => each.id);
    expect(queued).toEqual([first.id, second.id]);
  });

  it("absorbs a tag the item already carries, keeping the first attribution", async () => {
    const opened = pool();
    const { pool: p } = opened;
    const item = await captured(p);
    await p.items.tag(item.id, KIND_QUOTE, { kind: "person" });
    await takeMirrorWork(p);
    opened.clock.set("2026-08-06T11:00:00.000Z");

    const again = succeeded(
      await p.items.tag(item.id, KIND_QUOTE, {
        kind: "source",
        source: "watched-folder" as never,
      }),
    ).item;

    expect(again.tags).toEqual([
      {
        name: KIND_QUOTE,
        by: { kind: "person" },
        addedAt: "2026-08-06T09:00:00.000Z",
      },
    ]);
    // Nothing changed, so nothing is owed and nothing is logged.
    expect(await takeMirrorWork(p)).toEqual([]);
    expect(
      (await p.actions.read({ item: item.id }, ALL)).values.filter(
        (action) => action.kind === "tagged",
      ),
    ).toHaveLength(1);
  });

  it("removes a tag, and absorbs the removal of one that is not there", async () => {
    const { pool: p } = pool();
    const item = await captured(p);
    await p.items.tag(item.id, KIND_QUOTE, { kind: "person" });

    const untagged = succeeded(
      await p.items.untag(item.id, KIND_QUOTE, PERSON),
    ).item;
    expect(names(untagged)).toEqual([]);

    const again = succeeded(
      await p.items.untag(item.id, KIND_QUOTE, PERSON),
    ).item;
    expect(names(again)).toEqual([]);
    expect(
      (await p.actions.read({ item: item.id }, ALL)).values.filter(
        (action) => action.kind === "untagged",
      ),
    ).toHaveLength(1);
  });

  it("refuses an id no item has, either way round", async () => {
    const { pool: p } = pool();
    const missing = "nobody" as ItemId;

    expect(
      await p.items.tag(missing, KIND_QUOTE, { kind: "person" }),
    ).toMatchObject({
      kind: "refused",
      refusal: { kind: "no-such-item", item: missing },
    });
    expect(await p.items.untag(missing, KIND_QUOTE, PERSON)).toMatchObject({
      kind: "refused",
      refusal: { kind: "no-such-item", item: missing },
    });
  });

  it("classifies an item something was revised from, either way round", async () => {
    const { pool: p } = pool();
    const item = await captured(p);
    await p.items.tag(item.id, KIND_QUOTE, PERSON);
    await p.routing.markProcessed(item.id, { note: "pasted into the vault" });

    const outcome = succeeded(
      await p.items.edit(
        item.id,
        {
          source: item.source,
          sourceItemId: "edit-1",
          payload: { ...item.payload, content: { text: "a second thought" } },
        },
        PERSON,
      ),
    );
    if (outcome.kind !== "revised") throw new Error("expected a revision");

    // Classification is not content, so nothing that seals a capture reaches it.
    expect(
      names(
        succeeded(await p.items.tag(item.id, tag("kind/note"), PERSON)).item,
      ),
    ).toEqual([tag("kind/note"), KIND_QUOTE]);
    expect(
      names(succeeded(await p.items.untag(item.id, KIND_QUOTE, PERSON)).item),
    ).toEqual([tag("kind/note")]);

    // The revision took the tags it was made with, and not the one added since.
    expect(
      names(
        succeeded(await p.items.untag(outcome.revision.id, KIND_QUOTE, PERSON))
          .item,
      ),
    ).toEqual([]);
  });

  it("trims a tag, so the same name is one tag however it is spelled", async () => {
    const { pool: p } = pool();
    const item = await captured(p);

    await p.items.tag(item.id, tag("  kind/quote  "), PERSON);
    const again = succeeded(
      await p.items.tag(item.id, KIND_QUOTE, PERSON),
    ).item;

    expect(names(again)).toEqual([KIND_QUOTE]);
    // Absorbed, so the untrimmed spelling matched what is stored.
    expect(
      succeeded(await p.items.untag(item.id, tag(" kind/quote"), PERSON)).item,
    ).toMatchObject({ tags: [] });
  });

  it("refuses a tag with nothing in it, either way round", async () => {
    const { pool: p } = pool();
    const item = await captured(p);

    for (const blank of ["", "   "]) {
      expect(await p.items.tag(item.id, tag(blank), PERSON)).toMatchObject({
        kind: "refused",
        refusal: { kind: "tag-invalid", tag: blank },
      });
      expect(await p.items.untag(item.id, tag(blank), PERSON)).toMatchObject({
        kind: "refused",
        refusal: { kind: "tag-invalid", tag: blank },
      });
    }
  });

  it("drops a blank tag a capture carried rather than losing the capture", async () => {
    const { pool: p } = pool();
    const item = await captured(p, { tags: ["  kind/quote ", "   "] });

    expect(names(item)).toEqual([KIND_QUOTE]);
  });

  it("records the agent that removed a tag, which need not be a person", async () => {
    const { pool: p } = pool();
    const item = await captured(p);
    await p.items.tag(item.id, KIND_QUOTE, PERSON);

    await p.items.untag(item.id, KIND_QUOTE, {
      kind: "provider",
      provider: "tagger" as never,
    });

    const logged = await p.actions.read({ item: item.id }, ALL);
    expect(
      logged.values.find((action) => action.kind === "untagged"),
    ).toMatchObject({ by: { kind: "provider", provider: "tagger" } });
  });

  it("leaves an action and a mirror job for each half", async () => {
    const opened = pool();
    const { pool: p } = opened;
    const item = await captured(p);
    // Drains what the capture itself owed, so what is left is the tagging's.
    await takeMirrorWork(p);

    await p.items.tag(item.id, KIND_QUOTE, { kind: "person" });
    expect(await takeMirrorWork(p)).toEqual([item.id]);

    opened.clock.set("2026-08-06T10:00:00.000Z");
    await p.items.untag(item.id, KIND_QUOTE, PERSON);
    expect(await takeMirrorWork(p)).toEqual([item.id]);

    const logged = await p.actions.read(
      { item: item.id },
      {
        limit: 50,
        order: "oldest-first",
      },
    );
    expect(logged.values.map((action) => action.kind)).toEqual([
      "captured",
      "tagged",
      "untagged",
    ]);
    expect(logged.values[1]).toMatchObject({
      by: { kind: "person" },
      detail: { tag: KIND_QUOTE },
    });
    expect(logged.values[2]).toMatchObject({
      by: { kind: "person" },
      detail: { tag: KIND_QUOTE },
    });
  });

  it("carries a source's own tags into the mirror with their attribution", async () => {
    const { pool: p } = pool();
    const item = await captured(p, { tags: ["project/fiction-a"] });

    await p.items.tag(item.id, KIND_QUOTE, { kind: "person" });

    const record = await itemRecord(p, item.id);
    expect(record?.item.tags).toEqual([
      {
        name: KIND_QUOTE,
        by: { kind: "person" },
        addedAt: "2026-08-06T09:00:00.000Z",
      },
      {
        name: "project/fiction-a" as TagName,
        by: { kind: "source", source: "scratchpad" },
        addedAt: "2026-08-06T09:00:00.000Z",
      },
    ]);
  });
});

describe("reading through a tag filter", () => {
  function only(...tags: readonly string[]): FeedFilter {
    const filter = tagFilter(tags);
    if (filter.kind === "refused") throw new Error("expected a filter");
    return { tags: filter.value };
  }

  it("reads each surface through it", async () => {
    const { pool: p } = pool();
    const quoted = await captured(p);
    const both = await captured(p, {
      id: "item-1",
      capturedAt: "2026-08-06T09:01:00.000Z",
    });
    await captured(p, { id: "item-2", capturedAt: "2026-08-06T09:02:00.000Z" });
    await p.items.tag(quoted.id, KIND_QUOTE, PERSON);
    await p.items.tag(both.id, KIND_QUOTE, PERSON);
    await p.items.tag(both.id, tag("project/a"), PERSON);
    await p.items.archive(quoted.id);

    const ids = (items: readonly Item[]) => items.map((item) => item.id);
    const filter = only(" kind/quote");

    expect(ids((await p.views.feed(ALL, filter)).values)).toEqual([
      both.id,
      quoted.id,
    ]);
    expect(ids((await p.views.queue(ALL, filter)).values)).toEqual([both.id]);
    expect(ids((await p.views.archived(ALL, filter)).values)).toEqual([
      quoted.id,
    ]);
  });
});

describe("reading the feed through states and sources", () => {
  it("reads any one of the states named, and the sources named, together with the tags", async () => {
    const { pool: p } = pool();
    const archived = await captured(p);
    const marked = await captured(p, {
      id: "item-1",
      capturedAt: "2026-08-06T09:01:00.000Z",
    });
    const relayed = await captured(p, {
      id: "item-2",
      source: "memos" as SourceId,
      capturedAt: "2026-08-06T09:02:00.000Z",
    });
    await p.items.archive(archived.id);
    await p.routing.markProcessed(marked.id);
    await p.items.tag(relayed.id, KIND_QUOTE, PERSON);

    const ids = (items: readonly Item[]) => items.map((item) => item.id);

    expect(
      ids((await p.views.feed(ALL, { states: ["routed", "archived"] })).values),
    ).toEqual([marked.id, archived.id]);
    expect(
      ids(
        (
          await p.views.feed(ALL, {
            states: ["unprocessed"],
            sources: ["memos" as SourceId],
            tags: succeeded(tagFilter(["kind/quote"])),
          })
        ).values,
      ),
    ).toEqual([relayed.id]);
    expect(
      ids(
        (await p.views.queue(ALL, { sources: ["memos" as SourceId] })).values,
      ),
    ).toEqual([relayed.id]);
  });
});
