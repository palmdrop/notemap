import { describe, expect, it } from "vitest";

import { createMemoryStore } from "../adapters/memory-store";
import type { Item } from "#api/types";
import { createClient } from "../client";
import type { PendingOperation } from "#outbox/operations";
import { read, until } from "#testing/observing";
import { anItem } from "#testing/pool";
import { json, mockTransport } from "#testing/transport";
import { HISTORY, retained } from "./retention";
import { cached, emptyState } from "./cache";
import { emptyPage } from "./pages";
import { filterOf } from "./filters";

/** Feed history: processed, so it is nobody's working set. */
function history(id: string, at: string): Item {
  return anItem(id, {
    modifiedAt: at,
    archived: { archivedAt: at },
  });
}

function anHourIn(hours: number): string {
  return `2020-01-01T${String(hours).padStart(2, "0")}:00:00.000Z`;
}

describe("retention", () => {
  it("caps feed history, oldest touched first, and spares the working set", async () => {
    const store = createMemoryStore();
    const old = [...Array(HISTORY + 10).keys()].map((at) =>
      history(`old-${String(at)}`, anHourIn(at % 24)),
    );
    await store.writeItems([
      ...old,
      anItem("work"),
      history("pending-on", "2020-06-01T00:00:00.000Z"),
    ]);
    await store.writeOperation({
      id: "op-1",
      operation: { kind: "unarchive", item: "pending-on" },
      at: "2026-08-17T11:00:00.000Z",
      state: "refused",
    } satisfies PendingOperation);

    const transport = mockTransport(() => json(200, { values: [] }));
    transport.unreachable(true);
    const client = createClient({ transport, store });
    await client.enter("feed");
    await until(() => read(client.feed).failure !== undefined);

    const kept = read(client.feed).items.map((item) => item.id);

    expect(kept).toContain("work");
    expect(kept).toContain("pending-on");
    expect(kept.filter((id) => id.startsWith("old-"))).toHaveLength(HISTORY);
    expect(await store.readItems()).toHaveLength(HISTORY + 2);
  });

  it("keeps everything while there is less history than the cap", async () => {
    const store = createMemoryStore();
    await store.writeItems(
      [...Array(20).keys()].map((at) =>
        history(`old-${String(at)}`, anHourIn(at)),
      ),
    );

    const transport = mockTransport(() => json(200, { values: [] }));
    transport.unreachable(true);
    const client = createClient({ transport, store });
    await until(() => read(client.feed).items.length > 0);

    expect(read(client.feed).items).toHaveLength(20);
  });

  it("spares what a filtered page holds, as it spares the whole page's rows", () => {
    const empty = emptyState();
    const old = [...Array(HISTORY + 1).keys()].map((at) =>
      history(`old-${String(at)}`, anHourIn((at % 23) + 1)),
    );
    const drawn = history("drawn", anHourIn(0));
    const state = {
      ...empty,
      items: cached(empty, [...old, drawn]),
      filtered: {
        feed: {
          ...emptyPage("newest-first", filterOf({ tags: ["kind/quote"] })),
          ids: ["drawn"],
        },
      },
    };

    const kept = retained(state).items;

    expect(kept.has("drawn")).toBe(true);
    expect(kept.size).toBe(HISTORY + 1);
  });

  it("evicts again when the rows drawn change over the same cache", () => {
    const empty = emptyState();
    const old = [...Array(HISTORY + 2).keys()].map((at) =>
      history(`old-${String(at)}`, anHourIn((at % 23) + 1)),
    );
    const drawnOver = (ids: readonly string[]) => ({
      ...empty,
      items: cached(empty, old),
      feed: { ...empty.feed, ids },
    });
    const all = drawnOver(old.map((item) => item.id));
    const one = { ...all, feed: { ...all.feed, ids: ["old-0"] } };

    expect(retained(all)).toBe(all);
    expect(retained(all)).toBe(all);
    expect(retained(one).items.size).toBe(HISTORY + 1);
    expect(retained(one).items.has("old-0")).toBe(true);
  });

  it("spares every item a batch still to be sent names", () => {
    const empty = emptyState();
    const old = [...Array(HISTORY + 2).keys()].map((at) =>
      history(`old-${String(at)}`, anHourIn((at % 23) + 1)),
    );
    const named = [
      history("first", anHourIn(0)),
      history("second", anHourIn(0)),
    ];
    const batch: PendingOperation = {
      id: "operation",
      operation: {
        kind: "batch",
        batch: "batch-1",
        items: ["first", "second"],
        action: { kind: "archive" },
      },
      at: anHourIn(0),
      state: "pending",
    };
    const state = {
      ...empty,
      items: cached(empty, [...old, ...named]),
      outbox: [batch],
    };

    const kept = retained(state).items;

    expect(kept.has("first") && kept.has("second")).toBe(true);
  });
});
