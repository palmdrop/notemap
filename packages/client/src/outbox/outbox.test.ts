import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createFilesystemStore } from "../adapters/filesystem-store";
import { createMemoryStore } from "../adapters/memory-store";
import type { Item } from "#api/types";
import { Refused, Unauthenticated, Unreachable } from "../errors";
import { writable, type Writable } from "../observable/observable";
import { cached, emptyState, type ClientState } from "#state/cache";
import { withIds } from "#state/pages";
import { until } from "#testing/observing";
import { anItem, stoppedClock } from "#testing/pool";
import { replacing, type Landed, type Settlement } from "./handler";
import type { ClientStore } from "#ports/store";
import type { Operation } from "./operations";
import { createOutbox } from "./outbox";

const clock = stoppedClock();

/** Lets every queued microtask and the outbox's own awaits settle. */
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

type Outcome = {
  readonly item?: Item;
  readonly error?: unknown;
  readonly next?: readonly Operation[];
};

const answering = (outcome: Outcome): Settlement =>
  replacing(outcome.item as Item);

/**
 * The engine with the network held open, so a test decides when — and whether —
 * an operation is answered. The client's own drain is too fast to see between.
 */
function engineOver(
  items: readonly Item[],
  store: ClientStore = createMemoryStore(),
  report: (error: unknown) => void = () => undefined,
) {
  const sent: Operation[] = [];
  const reread: string[] = [];
  const rereadAll: string[][] = [];
  const waiting: ((outcome: Outcome) => void)[] = [];
  const released: Operation[] = [];
  const reported: unknown[] = [];

  const empty = emptyState();
  const state: Writable<ClientState> = writable({
    ...empty,
    items: cached(empty, items),
  });
  // The whole queue, so an item leaving and coming back is inside the window.
  state.update((current) => ({
    ...current,
    queue: {
      ...withIds(
        current.queue,
        items.map((item) => item.id),
      ),
      exhausted: true,
    },
  }));

  let minted = 0;

  const outbox = createOutbox({
    state,
    store,
    now: clock.now,
    mint: () => `op-${(minted += 1)}`,
    reread: (item) => {
      reread.push(item);
      return Promise.resolve();
    },
    rereadAll: (items) => {
      rereadAll.push([...items]);
      reread.push(...items);
      return Promise.resolve();
    },
    released: (operation) => {
      released.push(operation);
      return Promise.resolve();
    },
    report: (error) => {
      reported.push(error);
      report(error);
    },
    send: (operation) => {
      sent.push(operation);
      return new Promise<Landed>((resolve, reject) => {
        waiting.push((outcome) =>
          outcome.error === undefined
            ? resolve({
                settle: answering(outcome),
                next: outcome.next ?? [],
              })
            : reject(outcome.error),
        );
      });
    },
  });

  function answer(outcome: Outcome): void {
    for (const settle of waiting.splice(0)) settle(outcome);
  }

  return {
    outbox,
    state,
    sent,
    reread,
    rereadAll,
    released,
    reported,
    answer,
  };
}

const ARCHIVE: Operation = { kind: "archive", item: "one" };
const UNARCHIVE: Operation = { kind: "unarchive", item: "one" };

const ENVELOPE = {
  id: "two",
  source: "web",
  sourceItemId: "two",
  capturedAt: "2026-08-17T12:00:00.000Z",
  payload: { type: "text", content: {}, metadata: {}, assets: [] },
};

const ARCHIVED: Item = {
  ...anItem("one"),
  archived: { archivedAt: "2026-08-17T12:00:00.000Z" },
};

beforeEach(() => {
  clock.set("2026-08-17T12:00:00.000Z");
});

describe("opposing operations still in the outbox", () => {
  it("cancel each other out, and neither is sent", async () => {
    const { outbox, state, sent } = engineOver([anItem("one")]);

    clock.set("2026-08-17T12:00:01.000Z");
    expect(await outbox.enqueue(ARCHIVE)).toBe("op-1");
    expect(state.get().queue.ids).toEqual([]);

    clock.set("2026-08-17T12:00:02.000Z");
    expect(await outbox.enqueue(UNARCHIVE)).toBeUndefined();

    expect(state.get().queue.ids).toEqual(["one"]);
    expect(state.get().outbox).toEqual([]);

    await outbox.drain();
    expect(sent).toEqual([]);
  });

  it("refuse the one made earlier, however late it arrives", async () => {
    const { outbox, state } = engineOver([anItem("one")]);

    clock.set("2026-08-17T12:00:05.000Z");
    await outbox.enqueue(ARCHIVE);

    clock.set("2026-08-17T12:00:01.000Z");
    expect(await outbox.enqueue(UNARCHIVE)).toBeUndefined();

    expect(state.get().queue.ids).toEqual([]);
    expect(state.get().outbox).toHaveLength(1);
    expect(state.get().outbox[0]?.operation.kind).toBe("archive");
  });
});

/** A store whose first write waits for the test to let it land. */
function slowToWrite(base: ClientStore) {
  let landed: () => void = () => undefined;
  const writing = new Promise<void>((resolve) => {
    landed = resolve;
  });
  let first = true;

  const store: ClientStore = {
    ...base,
    async writeOperation(entry) {
      if (first) {
        first = false;
        await writing;
      }
      return base.writeOperation(entry);
    },
  };

  return { store, landed: () => landed() };
}

describe("an operation a drain reaches before the store has it", () => {
  it("is sent once the store has it, rather than read as another process's", async () => {
    const { store, landed } = slowToWrite(createMemoryStore());
    const { outbox, sent, answer } = engineOver([anItem("one")], store);

    clock.set("2026-08-17T12:00:01.000Z");
    const enqueued = outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    expect(sent).toHaveLength(0);

    landed();
    await enqueued;
    await until(() => sent.length > 0);
    answer({ item: anItem("one") });
    await draining;

    expect(sent).toEqual([ARCHIVE]);
    expect(await store.readOutbox()).toEqual([]);
  });

  it("is still cancelled by an opposing one enqueued during the write", async () => {
    const { store, landed } = slowToWrite(createMemoryStore());
    const { outbox, state, sent } = engineOver([anItem("one")], store);

    clock.set("2026-08-17T12:00:01.000Z");
    const archiving = outbox.enqueue(ARCHIVE);
    clock.set("2026-08-17T12:00:02.000Z");
    const unarchiving = outbox.enqueue(UNARCHIVE);
    landed();
    await Promise.all([archiving, unarchiving]);

    expect(state.get().outbox).toEqual([]);
    expect(await store.readOutbox()).toEqual([]);

    await outbox.drain();
    expect(sent).toEqual([]);
  });
});

/** A store that refuses the first operation it is given, once the test says so. */
function unableToWrite(base: ClientStore) {
  let refuse: (() => void) | undefined;
  let first = true;

  const store: ClientStore = {
    ...base,
    writeOperation(entry) {
      if (!first) return base.writeOperation(entry);
      first = false;
      return new Promise<void>((_, reject) => {
        refuse = () => reject(new Error("the disk is full"));
      });
    },
  };

  return {
    store,
    refuse: async () => {
      await until(() => refuse !== undefined);
      refuse?.();
    },
  };
}

const CAPTURE: Operation = { kind: "capture", envelope: ENVELOPE };

describe("an operation the store could not hold", () => {
  it("is refused to its caller and leaves the state as it was", async () => {
    const { store, refuse } = unableToWrite(createMemoryStore());
    const { outbox, state, sent } = engineOver([anItem("one")], store);
    const before = state.get();

    const enqueued = outbox.enqueue(CAPTURE);
    await refuse();

    await expect(enqueued).rejects.toThrow("the disk is full");
    expect(state.get()).toEqual(before);
    expect(state.get().items.has("two")).toBe(false);
    expect(state.get().outbox).toEqual([]);

    await outbox.drain();
    expect(sent).toEqual([]);
  });

  it("is not sent by a drain that reached it during the write", async () => {
    const { store, refuse } = unableToWrite(createMemoryStore());
    const { outbox, state, sent } = engineOver([anItem("one")], store);
    const before = state.get();

    const enqueued = outbox.enqueue(CAPTURE);
    const draining = outbox.drain();
    await refuse();

    await expect(enqueued).rejects.toThrow("the disk is full");
    await draining;

    expect(sent).toEqual([]);
    expect(state.get()).toEqual(before);
  });

  it("is not undone twice when an opposing one cancelled it during the write", async () => {
    const { store, refuse } = unableToWrite(createMemoryStore());
    const { outbox, state } = engineOver([anItem("one")], store);

    clock.set("2026-08-17T12:00:01.000Z");
    const archiving = outbox.enqueue(ARCHIVE);
    await outbox.enqueue({ kind: "tag", item: "one", tag: "later" });
    clock.set("2026-08-17T12:00:02.000Z");
    const unarchiving = outbox.enqueue(UNARCHIVE);
    await refuse();

    await expect(archiving).rejects.toThrow("the disk is full");
    await unarchiving;

    const one = state.get().items.get("one");
    expect(one?.archived).toBeUndefined();
    expect(one?.tags?.map((tag) => tag.name)).toContain("later");
    expect(state.get().queue.ids).toEqual(["one"]);
    expect(state.get().outbox.map((held) => held.operation.kind)).toEqual([
      "tag",
    ]);
  });
});

describe("a store that fails while an operation is sent", () => {
  it("settles the drain when leasing throws, reports it, and leaves the entry for the next drain", async () => {
    const base = createMemoryStore();
    let failing = true;
    const store: ClientStore = {
      ...base,
      leaseOperation(id, now, until) {
        if (failing) return Promise.reject(new Error("the disk is gone"));
        return base.leaseOperation(id, now, until);
      },
    };
    const { outbox, state, sent, reported, answer } = engineOver(
      [anItem("one")],
      store,
    );

    await outbox.enqueue(ARCHIVE);
    await outbox.drain();

    expect(reported).toHaveLength(1);
    expect(sent).toEqual([]);
    expect(state.get().outbox[0]?.state).toBe("pending");

    failing = false;
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;

    expect(sent).toEqual([ARCHIVE]);
    expect(state.get().outbox).toEqual([]);
  });

  it("settles the drain when recording the refusal throws, leaving memory as the store has it", async () => {
    const base = createMemoryStore();
    let writes = 0;
    const store: ClientStore = {
      ...base,
      writeOperation(entry) {
        writes += 1;
        if (writes > 1) return Promise.reject(new Error("the disk is gone"));
        return base.writeOperation(entry);
      },
    };
    const { outbox, state, reported, answer } = engineOver(
      [anItem("one")],
      store,
    );

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(reported).toHaveLength(1);
    expect(state.get().outbox[0]?.state).toBe("sending");
    expect((await base.readOutbox())[0]?.state).toBe("sending");
    expect(state.get().queue.ids).not.toContain("one");
  });

  it("settles the drain when reading the store back after a lost lease throws", async () => {
    const base = createMemoryStore();
    let reads = 0;
    const store: ClientStore = {
      ...base,
      leaseOperation: () => Promise.resolve(undefined),
      readOutbox() {
        reads += 1;
        if (reads > 1) return Promise.reject(new Error("the disk is gone"));
        return base.readOutbox();
      },
    };
    const { outbox, reported, sent } = engineOver([anItem("one")], store);

    await outbox.enqueue(ARCHIVE);
    await outbox.drain();

    expect(reported).toHaveLength(1);
    expect(sent).toEqual([]);
  });

  it("settles the drain even when the report itself throws", async () => {
    const base = createMemoryStore();
    const store: ClientStore = {
      ...base,
      leaseOperation: () => Promise.reject(new Error("the disk is gone")),
    };
    const { outbox } = engineOver([anItem("one")], store, () => {
      throw new Error("the report threw");
    });

    await outbox.enqueue(ARCHIVE);
    await outbox.drain();
  });

  it("does not send what is queued behind it on the same item, and sends it next drain", async () => {
    const base = createMemoryStore();
    let failing = true;
    const store: ClientStore = {
      ...base,
      leaseOperation(id, now, until) {
        if (failing && id === "op-1")
          return Promise.reject(new Error("the disk is gone"));
        return base.leaseOperation(id, now, until);
      },
    };
    const TAG: Operation = { kind: "tag", item: "two", tag: "idea" };
    const { outbox, sent, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(CAPTURE);
    await outbox.enqueue(TAG);
    await outbox.drain();

    expect(sent).toEqual([]);

    failing = false;
    const draining = outbox.drain();
    await flush();
    answer({ item: anItem("two") });
    await flush();
    answer({ item: anItem("two") });
    await draining;

    expect(sent).toEqual([CAPTURE, TAG]);
  });
});

describe("a store that fails once the pool has taken an operation", () => {
  it("settles the operation as landed, reports the failure, and records no refusal", async () => {
    const base = createMemoryStore();
    const store: ClientStore = {
      ...base,
      removeOperation: () => Promise.reject(new Error("the disk is gone")),
    };
    const { outbox, state, reported, answer } = engineOver(
      [anItem("one")],
      store,
    );

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;

    expect(reported).toHaveLength(1);
    expect(state.get().outbox).toEqual([]);
    expect(state.get().queue.ids).not.toContain("one");
    expect(state.get().items.get("one")?.archived).toBeDefined();
    expect((await base.readOutbox()).map((entry) => entry.state)).not.toContain(
      "refused",
    );
  });

  it("settles the operation as landed where what follows it cannot be queued", async () => {
    const base = createMemoryStore();
    let writes = 0;
    const store: ClientStore = {
      ...base,
      writeOperation(entry) {
        writes += 1;
        if (writes > 1) return Promise.reject(new Error("the disk is gone"));
        return base.writeOperation(entry);
      },
    };
    const TAG: Operation = { kind: "tag", item: "one", tag: "idea" };
    const { outbox, state, reported, answer } = engineOver(
      [anItem("one")],
      store,
    );

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED, next: [TAG] });
    await draining;

    expect(reported).toHaveLength(1);
    expect(state.get().outbox).toEqual([]);
    expect(state.get().queue.ids).not.toContain("one");
    expect(state.get().items.get("one")?.archived).toBeDefined();
  });

  it("leaves the outbox as landed where its answer cannot be drawn", async () => {
    const { outbox, state, reported, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({});
    await draining;

    expect(reported).toHaveLength(1);
    expect(state.get().outbox).toEqual([]);
    expect(state.get().queue.ids).not.toContain("one");
  });
});

describe("a landed entry the store would not let go of", () => {
  /** A store whose removals fail while `failing` holds, counting each one asked. */
  function stubborn() {
    const base = createMemoryStore();
    const state = { failing: true, removals: 0 };
    const store: ClientStore = {
      ...base,
      removeOperation(id) {
        state.removals += 1;
        if (state.failing) return Promise.reject(new Error("the disk is gone"));
        return base.removeOperation(id);
      },
    };
    return { base, store, state };
  }

  const TAG: Operation = { kind: "tag", item: "one", tag: "idea" };
  const UNTAG: Operation = { kind: "untag", item: "one", tag: "idea" };

  it("is removed at the next drain the store allows it, and never sent again", async () => {
    const { base, store, state: disk } = stubborn();
    const { outbox, sent, released, answer } = engineOver(
      [anItem("one")],
      store,
    );

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;
    expect(await base.readOutbox()).toHaveLength(1);
    expect(released).toEqual([]);

    await outbox.drain();
    expect(disk.removals).toBe(2);
    expect(await base.readOutbox()).toHaveLength(1);

    disk.failing = false;
    await outbox.drain();

    expect(await base.readOutbox()).toEqual([]);
    expect(released).toEqual([ARCHIVE]);
    expect(sent).toEqual([ARCHIVE]);
  });

  it("says it landed while the store still holds it", async () => {
    const { store } = stubborn();
    const { outbox, state, answer } = engineOver([anItem("one")], store);

    const id = await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;

    expect(state.get().outbox).toEqual([]);
    expect(outbox.left(id!)).toEqual({ kind: "landed" });
  });

  it("is tried again before its lease lapses, counted from when the send began", async () => {
    const { store } = stubborn();
    const { outbox, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    clock.set("2026-08-17T12:00:45.000Z");
    answer({ item: ARCHIVED });

    expect(await draining).toBe("2026-08-17T12:00:50.000Z");
  });

  it("is tried again ten seconds on where its lease is young", async () => {
    const { store } = stubborn();
    const { outbox, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    clock.set("2026-08-17T12:00:05.000Z");
    answer({ item: ARCHIVED });

    expect(await draining).toBe("2026-08-17T12:00:15.000Z");
  });

  it("holds back what follows it on its item until it is out of the store", async () => {
    const { base, store, state: disk } = stubborn();
    const { outbox, sent, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(TAG);
    const first = outbox.drain();
    await flush();
    answer({ item: anItem("one") });
    await first;

    clock.set("2026-08-17T12:00:01.000Z");
    await outbox.enqueue(UNTAG);
    await outbox.drain();
    expect(sent).toEqual([TAG]);

    disk.failing = false;
    const second = outbox.drain();
    await until(() => sent.length === 2);
    answer({ item: anItem("one") });
    await second;

    expect(sent).toEqual([TAG, UNTAG]);
    expect(await base.readOutbox()).toEqual([]);
  });

  it("is removed when the outbox is let go of, or reported as still held", async () => {
    const { base, store, state: disk } = stubborn();
    const { outbox, reported, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;
    reported.splice(0);

    await outbox.clearLanded();
    expect(String(reported.at(-1))).toContain("still holds it");

    disk.failing = false;
    reported.splice(0);
    await outbox.clearLanded();
    expect(reported).toEqual([]);
    expect(await base.readOutbox()).toEqual([]);
  });
});

describe("an answer landing while more about its item is still to send", () => {
  const words = (text: string) => ({
    type: "note",
    content: { text },
    metadata: {},
    assets: [],
  });
  const EDIT: Operation = {
    kind: "edit",
    item: "one",
    envelope: { source: "web", sourceItemId: "e", payload: words("edited") },
  };
  const TAG: Operation = { kind: "tag", item: "one", tag: "idea" };
  const tagsOf = (state: ClientState) =>
    state.items.get("one")?.tags?.map((tag) => tag.name);
  const wordsOf = (state: ClientState) =>
    state.items.get("one")?.payload.content["text"];

  it("keeps an edit's words drawn over a tag's answer", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    await outbox.enqueue(EDIT);
    const draining = outbox.drain();
    await flush();
    answer({
      item: anItem("one", {
        tags: [{ name: "idea", by: { kind: "person" }, addedAt: "now" }],
      }),
    });
    await flush();

    expect(wordsOf(state.get())).toBe("edited");
    expect(tagsOf(state.get())).toEqual(["idea"]);

    answer({ item: anItem("one", { payload: words("edited") }) });
    await draining;
  });

  it("keeps a tag drawn over an edit's answer", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(EDIT);
    await outbox.enqueue(TAG);
    const draining = outbox.drain();
    await flush();
    answer({ item: anItem("one", { payload: words("edited") }) });
    await flush();

    expect(tagsOf(state.get())).toEqual(["idea"]);
    expect(wordsOf(state.get())).toBe("edited");

    answer({ item: anItem("one") });
    await draining;
  });

  it("keeps an unarchive drawn over an archive's answer", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    clock.set("2026-08-17T12:00:01.000Z");
    await outbox.enqueue(UNARCHIVE);
    answer({ item: ARCHIVED });
    await flush();

    expect(state.get().items.get("one")?.archived).toBeUndefined();
    expect(state.get().queue.ids).toEqual(["one"]);

    answer({ item: anItem("one") });
    await draining;
  });

  const elsewhere = { archivedAt: "2026-08-17T11:59:00.000Z", reason: "other" };

  it("leaves an archive refused after a redraw as the pool's answer said", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: anItem("one", { archived: elsewhere }) });
    await flush();

    answer({ error: new Refused("already-archived", "already archived") });
    await draining;

    expect(state.get().items.get("one")?.archived).toEqual(elsewhere);
    expect(state.get().queue.ids).toEqual([]);
  });

  it("takes an archive whose write failed back to the answer it was drawn over meanwhile", async () => {
    const base = createMemoryStore();
    let writes = 0;
    let fail = (): void => {};
    const failing = new Promise<void>((done) => (fail = done));
    const store: ClientStore = {
      ...base,
      async writeOperation(entry) {
        writes += 1;
        if (writes === 2) {
          await failing;
          throw new Error("the disk is gone");
        }
        return base.writeOperation(entry);
      },
    };
    const { outbox, state, answer } = engineOver([anItem("one")], store);

    await outbox.enqueue(TAG);
    const draining = outbox.drain();
    await flush();
    const enqueuing = outbox.enqueue(ARCHIVE);
    await flush();

    answer({ item: anItem("one", { archived: elsewhere }) });
    await flush();
    fail();
    await expect(enqueuing).rejects.toThrow("the disk is gone");
    await draining;

    expect(state.get().items.get("one")?.archived).toEqual(elsewhere);
    expect(state.get().queue.ids).toEqual([]);
  });

  it("leaves an edit refused after a redraw with the words the pool's answer said", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    await outbox.enqueue(EDIT);
    const draining = outbox.drain();
    await flush();
    answer({ item: anItem("one", { payload: words("elsewhere") }) });
    await flush();
    expect(wordsOf(state.get())).toBe("edited");

    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(wordsOf(state.get())).toBe("elsewhere");
  });

  it("redraws a batch over the items that landed alone, and takes back each as it was", async () => {
    const { outbox, state, answer } = engineOver([
      anItem("one"),
      anItem("two"),
    ]);

    await outbox.enqueue(TAG);
    await outbox.enqueue({
      kind: "batch",
      batch: "b1",
      items: ["one", "two"],
      action: { kind: "archive" },
    });
    const draining = outbox.drain();
    await flush();
    answer({ item: anItem("one", { archived: elsewhere }) });
    await flush();

    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(state.get().items.get("one")?.archived).toEqual(elsewhere);
    expect(state.get().items.get("two")?.archived).toBeUndefined();
    expect(state.get().queue.ids).toEqual(["two"]);
  });

  it("takes back an archive redrawn over a tag's answer where it is refused after", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({
      item: anItem("one", {
        tags: [{ name: "idea", by: { kind: "person" }, addedAt: "now" }],
      }),
    });
    await flush();
    expect(state.get().items.get("one")?.archived).toBeDefined();

    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(state.get().items.get("one")?.archived).toBeUndefined();
    expect(state.get().queue.ids).toEqual(["one"]);
  });

  it("still takes back what is redrawn where it is refused after", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    clock.set("2026-08-17T12:00:01.000Z");
    await outbox.enqueue(TAG);
    await outbox.enqueue({ kind: "tag", item: "one", tag: "later" });
    answer({ item: ARCHIVED });
    await flush();
    expect(tagsOf(state.get())).toEqual(["idea", "later"]);

    answer({ error: new Refused("no-such-item", "that item is not here") });
    await flush();
    expect(tagsOf(state.get())).toEqual(["later"]);

    answer({ item: ARCHIVED });
    await draining;
  });
});

describe("a refusal's undo", () => {
  const refused = () => new Refused("no-such-item", "that item is not here");

  const editTo = (text: string): Operation => ({
    kind: "edit",
    item: "one",
    envelope: {
      source: "web",
      sourceItemId: text,
      payload: { type: "note", content: { text }, metadata: {}, assets: [] },
    },
  });
  const wordsOf = (state: ClientState) =>
    state.items.get("one")?.payload.content["text"];

  it("of an edit leaves a later edit's words drawn", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(editTo("first"));
    await outbox.enqueue(editTo("second"));
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    expect(wordsOf(state.get())).toBe("second");

    answer({ item: anItem("one") });
    await draining;
  });

  it("of two edits leaves the words the pool holds", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(editTo("first"));
    await outbox.enqueue(editTo("second"));
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();
    answer({ error: refused() });
    await draining;

    expect(wordsOf(state.get())).toBe("one");
  });

  it("of a later edit leaves the words an earlier one landed", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);
    const landed = anItem("one", {
      payload: {
        type: "note",
        content: { text: "first" },
        metadata: {},
        assets: [],
      },
    });

    await outbox.enqueue(editTo("first"));
    await outbox.enqueue(editTo("second"));
    const draining = outbox.drain();
    await flush();
    answer({ item: landed });
    await flush();
    answer({ error: refused() });
    await draining;

    expect(wordsOf(state.get())).toBe("first");
  });

  it("takes back its own tag and leaves a later one standing", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue({ kind: "tag", item: "one", tag: "a" });
    await outbox.enqueue({ kind: "tag", item: "one", tag: "b" });
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    expect(
      state
        .get()
        .items.get("one")
        ?.tags?.map((tag) => tag.name),
    ).toEqual(["b"]);

    answer({ item: anItem("one", { tags: [] }) });
    await draining;
  });

  it("puts back its own untag where another tag came off after it", async () => {
    const tagged = anItem("one", {
      tags: [
        {
          name: "a",
          by: { kind: "person" },
          addedAt: "2026-08-17T10:00:00.000Z",
        },
        {
          name: "b",
          by: { kind: "person" },
          addedAt: "2026-08-17T10:00:00.000Z",
        },
      ],
    });
    const { outbox, state, answer } = engineOver([tagged]);

    await outbox.enqueue({ kind: "untag", item: "one", tag: "a" });
    await outbox.enqueue({ kind: "untag", item: "one", tag: "b" });
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    expect(
      state
        .get()
        .items.get("one")
        ?.tags?.map((tag) => tag.name),
    ).toEqual(["a"]);

    answer({ item: anItem("one", { tags: [] }) });
    await draining;
  });

  it("of a tag leaves an archive made after it standing", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue({ kind: "tag", item: "one", tag: "a" });
    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    expect(state.get().items.get("one")?.archived).toBeDefined();
    expect(state.get().queue.ids).not.toContain("one");

    answer({ item: ARCHIVED });
    await draining;
  });

  it("of an archive leaves a tag made after it standing", async () => {
    const { outbox, state, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    await outbox.enqueue({ kind: "tag", item: "one", tag: "a" });
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    const held = state.get().items.get("one");
    expect(held?.archived).toBeUndefined();
    expect(held?.processedAt).toBe(anItem("one").processedAt);
    expect(held?.tags?.map((tag) => tag.name)).toEqual(["a"]);
    expect(state.get().queue.ids).toEqual(["one"]);

    answer({ item: anItem("one") });
    await draining;
  });

  it("of an archive leaves the row off the queue where it was archived again since", async () => {
    const { outbox, state, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    expect(sent).toEqual([ARCHIVE]);

    // Undiscarded while the discard is on its way, so the two cannot cancel;
    // discarded again, which cancels the undiscard and draws its own archive.
    clock.set("2026-08-17T12:00:01.000Z");
    await outbox.enqueue(UNARCHIVE);
    expect(state.get().queue.ids).toEqual(["one"]);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(ARCHIVE);
    expect(state.get().outbox.map((entry) => entry.operation.kind)).toEqual([
      "archive",
    ]);

    answer({ error: refused() });
    await draining;

    expect(state.get().items.get("one")?.archived).toBeDefined();
    expect(state.get().queue.ids).toEqual([]);
  });

  it("of an unarchive leaves a tag made after it standing", async () => {
    const { outbox, state, answer } = engineOver([ARCHIVED]);

    await outbox.enqueue(UNARCHIVE);
    await outbox.enqueue({ kind: "tag", item: "one", tag: "a" });
    const draining = outbox.drain();
    await flush();
    answer({ error: refused() });
    await flush();

    const held = state.get().items.get("one");
    expect(held?.archived).toEqual(ARCHIVED.archived);
    expect(held?.tags?.map((tag) => tag.name)).toEqual(["a"]);

    answer({ item: ARCHIVED });
    await draining;
  });
});

describe("an operation as it was handed over", () => {
  it("is held as a copy the caller can no longer change", async () => {
    const { outbox, state } = engineOver([anItem("one")]);
    const supplied = { heading: "Next" };

    await outbox.enqueue({
      kind: "tag",
      item: "one",
      tag: "route/todo",
      arguments: supplied,
    });
    supplied.heading = "Later";

    expect(state.get().outbox[0]?.operation).toMatchObject({
      arguments: { heading: "Next" },
    });
  });

  it("is refused before anything is applied where it cannot be copied", async () => {
    const store = createMemoryStore();
    const { outbox, state } = engineOver([anItem("one")], store);
    const before = state.get();

    await expect(
      outbox.enqueue({
        kind: "tag",
        item: "one",
        tag: "route/todo",
        arguments: new Proxy({ heading: "Next" }, {}),
      }),
    ).rejects.toThrow();

    expect(state.get()).toBe(before);
    expect(await store.readOutbox()).toEqual([]);
  });
});

describe("an operation already handed over", () => {
  it("does not cancel with a later one, even before it is recorded as sending", async () => {
    const { outbox, state, sent } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    // Claimed by the drain, but `send` has not yet written `sending`.
    void outbox.drain();
    expect(state.get().outbox[0]?.state).toBe("pending");

    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(UNARCHIVE);

    expect(sent).toEqual([ARCHIVE]);
    expect(state.get().outbox.map((held) => held.operation.kind)).toContain(
      "unarchive",
    );
  });

  it("does not cancel with a later one: the pool has it, so both go", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();

    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(UNARCHIVE);

    answer({ item: ARCHIVED });
    await flush();
    answer({ item: anItem("one") });
    await draining;

    expect(sent).toEqual([ARCHIVE, UNARCHIVE]);
  });
});

describe("recalling an operation", () => {
  const TAG: Operation = { kind: "tag", item: "one", tag: "route/research" };
  const tagged = (state: ClientState) =>
    state.items.get("one")?.tags?.map((held) => held.name) ?? [];
  const isTag = (operation: Operation) => operation.kind === "tag";

  it("takes back one nothing has sent, undrawn, and sends nothing", async () => {
    const { outbox, state, sent } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    expect(tagged(state.get())).toContain("route/research");

    await outbox.recall("one", isTag);

    expect(tagged(state.get())).not.toContain("route/research");
    expect(state.get().outbox).toEqual([]);
    await outbox.drain();
    expect(sent).toEqual([]);
  });

  it("takes back one a drain is holding behind another, before it is sent", async () => {
    const { outbox, state, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(TAG);
    const draining = outbox.drain();
    await flush();
    expect(sent).toEqual([ARCHIVE]);

    const recalling = outbox.recall("one", isTag);
    answer({ item: ARCHIVED });
    await recalling;
    await draining;

    expect(sent).toEqual([ARCHIVE]);
    expect(state.get().outbox).toEqual([]);
  });

  it("waits for one already on its way, so what follows reaches the pool behind it", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(TAG);
    const draining = outbox.drain();
    await flush();
    expect(sent).toEqual([TAG]);

    let recalled = false;
    const recalling = outbox.recall("one", isTag).then(() => {
      recalled = true;
    });
    await flush();
    expect(recalled).toBe(false);

    answer({ item: anItem("one") });
    await recalling;
    await draining;
    expect(sent).toEqual([TAG]);
  });

  it("leaves alone what does not match, and another item's", async () => {
    const { outbox, state } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    await outbox.recall("one", isTag);
    await outbox.recall("two", () => true);

    expect(state.get().outbox.map((held) => held.operation)).toEqual([ARCHIVE]);
  });
});

describe("draining", () => {
  it("sends operations against one item in order, never overlapping", async () => {
    const { outbox, sent, answer } = engineOver([]);
    const capture: Operation = { kind: "capture", envelope: ENVELOPE };

    await outbox.enqueue(capture);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue({ kind: "archive", item: "two" });

    const draining = outbox.drain();
    await flush();

    // The archive has not gone: it waits for the capture that creates its item.
    expect(sent).toEqual([capture]);

    answer({ item: anItem("two") });
    await flush();
    expect(sent).toHaveLength(2);

    answer({ item: { ...anItem("two"), archived: { archivedAt: "now" } } });
    await draining;

    expect(sent.map((operation) => operation.kind)).toEqual([
      "capture",
      "archive",
    ]);
  });

  it("does not send the same operation twice when drained twice", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const first = outbox.drain();
    const second = outbox.drain();

    await flush();
    answer({ item: ARCHIVED });
    await Promise.all([first, second]);

    expect(sent).toEqual([ARCHIVE]);
  });

  it("rolls back a refusal, keeps it to be read, and does not retry it", async () => {
    const { outbox, state, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(state.get().queue.ids).toEqual(["one"]);
    expect(state.get().outbox[0]?.state).toBe("refused");
    expect(state.get().outbox[0]?.failure).toBe("that item is not here");

    await outbox.drain();
    expect(sent).toEqual([ARCHIVE]);
  });

  /**
   * The correctness requirement behind all of this: a session that lapsed while
   * the shell was away must not burn what is queued. A refusal is terminal, and
   * a shut door is not a refusal — the pool never weighed the work at all.
   */
  it("parks on a shut door rather than refusing, and drains once it opens", async () => {
    const { outbox, state, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const first = outbox.drain();
    await flush();
    answer({ error: new Unauthenticated() });
    await first;

    expect(state.get().outbox[0]?.state).toBe("unreachable");
    // The optimistic state stands: the item is still out of the queue.
    expect(state.get().queue.ids).toEqual([]);

    const second = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await second;

    expect(sent).toEqual([ARCHIVE, ARCHIVE]);
    expect(state.get().outbox).toEqual([]);
  });

  it("parks every entry behind it, not only the one that met the door", async () => {
    const { outbox, state, answer } = engineOver([
      anItem("one"),
      anItem("two"),
    ]);

    await outbox.enqueue(ARCHIVE);
    await outbox.enqueue({ kind: "archive", item: "two" });

    const draining = outbox.drain();
    await flush();
    answer({ error: new Unauthenticated() });
    await flush();
    answer({ error: new Unauthenticated() });
    await draining;

    expect(state.get().outbox.map((entry) => entry.state)).toEqual([
      "unreachable",
      "unreachable",
    ]);
  });

  it("keeps an unreachable operation applied, and sends it again next time", async () => {
    const { outbox, state, sent, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const first = outbox.drain();
    await flush();
    answer({ error: new Unreachable(new Error("down")) });
    await first;

    expect(state.get().queue.ids).toEqual([]);
    expect(state.get().outbox[0]?.state).toBe("unreachable");

    const second = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await second;

    expect(sent).toEqual([ARCHIVE, ARCHIVE]);
    expect(state.get().outbox).toEqual([]);
  });
});

describe("an operation about many items", () => {
  const BATCH: Operation = {
    kind: "batch",
    batch: "b1",
    items: ["one", "two"],
    action: { kind: "archive" },
  };

  it("waits for what is already queued against any one of them", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one"), anItem("two")]);
    const before: Operation = { kind: "tag", item: "two", tag: "reading" };

    await outbox.enqueue(before);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(BATCH);

    const draining = outbox.drain();
    await flush();
    expect(sent).toEqual([before]);

    answer({ item: anItem("two") });
    await flush();
    expect(sent).toEqual([before, BATCH]);

    answer({ item: anItem("one") });
    await draining;
  });

  it("is waited for by what is queued after it against any one of them", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one"), anItem("two")]);
    const after: Operation = { kind: "tag", item: "one", tag: "reading" };

    await outbox.enqueue(BATCH);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(after);

    const draining = outbox.drain();
    await flush();
    expect(sent).toEqual([BATCH]);

    answer({ item: anItem("one") });
    await flush();
    expect(sent).toEqual([BATCH, after]);

    answer({ item: anItem("one") });
    await draining;
  });

  it("is sent after one queued before it is refused", async () => {
    const { outbox, sent, answer } = engineOver([anItem("one"), anItem("two")]);
    const before: Operation = { kind: "tag", item: "two", tag: "reading" };

    await outbox.enqueue(before);
    clock.set("2026-08-17T12:00:02.000Z");
    await outbox.enqueue(BATCH);

    const draining = outbox.drain();
    await flush();
    answer({ error: new Refused("no-such-item", "that item is not here") });
    await flush();
    expect(sent).toEqual([before, BATCH]);

    answer({ item: anItem("one") });
    await draining;
  });
});

describe("an operation leaving the outbox", () => {
  it("is released once the pool has taken it", async () => {
    const { outbox, released, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ item: ARCHIVED });
    await draining;

    expect(released).toEqual([ARCHIVE]);
  });

  it("is released when a refusal is dismissed, and not while it stands", async () => {
    const { outbox, state, released, answer } = engineOver([anItem("one")]);

    await outbox.enqueue(ARCHIVE);
    const draining = outbox.drain();
    await flush();
    answer({ error: new Refused("no-such-item", "that item is not here") });
    await draining;

    expect(released).toEqual([]);

    await outbox.dismiss(state.get().outbox[0]!.id);
    expect(released).toEqual([ARCHIVE]);
  });
});

/**
 * Two processes over one directory, each a store of its own over it. The
 * network is held open on both, so what each has sent is what it decided to.
 */
describe("two outboxes over one store", () => {
  let directory = "";

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "notemap-outbox-"));
  });

  afterEach(() => rm(directory, { recursive: true, force: true }));

  const another = () =>
    engineOver([anItem("one")], createFilesystemStore(directory));

  /** The first process, holding the lease on an archive it is sending. */
  async function sending() {
    const first = another();
    await first.outbox.enqueue(ARCHIVE);
    const draining = first.outbox.drain();
    await until(() => first.sent.length > 0);
    return { ...first, draining };
  }

  it("leaves alone what the other is sending, and says until when", async () => {
    const first = await sending();

    const second = another();
    expect(await second.outbox.drain()).toBe("2026-08-17T12:01:00.000Z");

    expect(first.sent).toEqual([ARCHIVE]);
    expect(second.sent).toEqual([]);
    expect(second.state.get().outbox.map((held) => held.state)).toEqual([
      "sending",
    ]);
  });

  it("takes over a lease the other abandoned, once it lapses", async () => {
    await sending();

    const second = another();
    await second.outbox.drain();
    expect(second.sent).toEqual([]);

    clock.set("2026-08-17T12:01:00.000Z");
    void second.outbox.drain();
    await until(() => second.sent.length > 0);

    expect(second.sent).toEqual([ARCHIVE]);
    expect(
      (await createFilesystemStore(directory).readOutbox())[0]?.until,
    ).toBe("2026-08-17T12:02:00.000Z");
  });

  it("does not send what the other landed while it waited", async () => {
    const first = await sending();

    const second = another();
    await second.outbox.drain();

    first.answer({ item: ARCHIVED });
    await first.draining;

    clock.set("2026-08-17T12:01:00.000Z");
    expect(await second.outbox.drain()).toBeUndefined();

    expect(second.sent).toEqual([]);
    expect(second.state.get().outbox).toEqual([]);
  });

  it("reads back the item of one the other landed, once it leaves", async () => {
    const first = await sending();

    const second = another();
    await second.outbox.drain();
    expect(second.reread).toEqual([]);

    first.answer({ item: ARCHIVED });
    await first.draining;
    await second.outbox.drain();

    expect(second.reread).toEqual(["one"]);
  });

  it("reads back the item of one the other saw refused, once it is refused", async () => {
    const first = await sending();

    const second = another();
    await second.outbox.drain();

    first.answer({
      error: new Refused("no-such-item", "that item is not here"),
    });
    await first.draining;
    await second.outbox.drain();

    expect(second.state.get().outbox.map((held) => held.state)).toEqual([
      "refused",
    ]);
    expect(second.reread).toEqual(["one"]);

    await second.outbox.drain();
    expect(second.reread).toEqual(["one"]);
  });

  it("reads back the item of one the other refused while its lease was asked for", async () => {
    const first = await sending();
    const base = createFilesystemStore(directory);
    let asked = false;
    let open = () => {};
    const gate = new Promise<void>((done) => (open = done));
    const second = engineOver([anItem("one")], {
      ...base,
      leaseOperation: async (...args) => {
        asked = true;
        await gate;
        return base.leaseOperation(...args);
      },
    });
    await second.outbox.drain();

    clock.set("2026-08-17T12:01:00.000Z");
    const draining = second.outbox.drain();
    await until(() => asked);
    first.answer({
      error: new Refused("no-such-item", "that item is not here"),
    });
    await first.draining;
    open();
    await draining;

    expect(second.sent).toEqual([]);
    expect(second.state.get().outbox.map((held) => held.state)).toEqual([
      "refused",
    ]);
    expect(second.reread).toEqual(["one"]);
  });

  it("takes back what it drew of its own where the other took it up and saw it refused", async () => {
    const first = another();
    await first.outbox.enqueue(ARCHIVE);
    expect(first.state.get().items.get("one")?.archived).toBeDefined();

    const second = another();
    const draining = second.outbox.drain();
    await until(() => second.sent.length > 0);
    second.answer({
      error: new Refused("no-such-item", "that item is not here"),
    });
    await draining;

    await first.outbox.drain();

    expect(first.sent).toEqual([]);
    expect(first.state.get().outbox.map((held) => held.state)).toEqual([
      "refused",
    ]);
    expect(first.state.get().items.get("one")?.archived).toBeUndefined();
    expect(first.reread).toEqual([]);
  });

  it("reads back the items of what the other landed in one read", async () => {
    const first = another();
    await first.outbox.enqueue(ARCHIVE);
    await first.outbox.enqueue({ kind: "tag", item: "two", tag: "idea" });
    const draining = first.outbox.drain();
    await until(() => first.sent.length === 2);

    const second = another();
    await second.outbox.drain();

    first.answer({ item: ARCHIVED });
    await draining;
    await second.outbox.drain();

    expect(second.rereadAll).toEqual([["one", "two"]]);
  });

  it("reads back the item of its own that another process landed first", async () => {
    const base = createMemoryStore();
    const store: ClientStore = {
      ...base,
      leaseOperation: () => Promise.resolve(undefined),
      readOutbox: () => Promise.resolve([]),
    };
    const { outbox, state, reread, sent } = engineOver([anItem("one")], store);

    const id = await outbox.enqueue(ARCHIVE);
    await outbox.drain();

    expect(sent).toEqual([]);
    expect(state.get().outbox).toEqual([]);
    expect(reread).toEqual(["one"]);
    expect(outbox.left(id!)).toEqual({ kind: "landed" });
  });

  it("says one the other process landed left by landing", async () => {
    const first = another();
    const id = await first.outbox.enqueue(ARCHIVE);
    const draining = first.outbox.drain();
    await until(() => first.sent.length > 0);

    const second = another();
    await second.outbox.drain();
    expect(second.outbox.held(id!)).toBe(true);
    expect(second.outbox.left(id!)).toBeUndefined();

    first.answer({ item: ARCHIVED });
    await draining;
    await second.outbox.drain();

    expect(second.state.get().outbox).toEqual([]);
    expect(second.outbox.left(id!)).toEqual({ kind: "landed" });
  });

  it("takes up what the other enqueued and never sent", async () => {
    const first = another();
    await first.outbox.enqueue(ARCHIVE);

    const second = another();
    void second.outbox.drain();
    await until(() => second.sent.length > 0);

    expect(second.sent).toEqual([ARCHIVE]);
  });

  it("sends an operation both reach at once exactly once", async () => {
    const first = another();
    await first.outbox.enqueue(ARCHIVE);
    const second = another();
    const third = another();

    void first.outbox.drain();
    void second.outbox.drain();
    void third.outbox.drain();
    const sent = () => [...first.sent, ...second.sent, ...third.sent];
    await until(() => sent().length > 0);
    await flush();
    await flush();

    expect(sent()).toEqual([ARCHIVE]);
  });
});
