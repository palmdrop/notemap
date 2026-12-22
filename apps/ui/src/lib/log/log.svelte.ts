import {
  Unreachable,
  saidBy,
  type Action,
  type ActionKind,
  type ActionPosition,
  type ItemId,
  type Order,
} from "@notemap/client";

import { SvelteMap, SvelteSet } from "svelte/reactivity";

import { client } from "../client/client";
import { drawable } from "./kinds";

/**
 * The log's walked page. The client keeps no page for it and writes none of it
 * to the store, so the shell holds what has been read — at module level rather
 * than per component, which is what lets the chrome say how much is shown.
 */
let order = $state<Order>("newest-first");
let item = $state<ItemId | undefined>(undefined);
let batch = $state<string | undefined>(undefined);
let kinds = $state<readonly ActionKind[] | undefined>(undefined);
let rows = $state<readonly Action[]>([]);
let after = $state<ActionPosition | undefined>(undefined);
let more = $state(false);
let loading = $state(false);
let answered = $state(false);
let refused = $state<string | undefined>(undefined);
let failed = $state(false);
/** What arrived from the watcher since the last read: the rows that move in. */
const heard = new SvelteSet<Action["id"]>();
/** Whether the walk from the start was asked for by the person, rather than by the watcher or a retry. */
let chosen = $state(false);

/**
 * Which walk is the current one. A read that lands after the log has been
 * turned around is answering for a page that no longer exists.
 */
let walking = 0;

/**
 * The subjects the cache did not hold: being read, or with nothing for the
 * pool to give. One whose read failed is left out, to be asked again with the
 * next read that names it.
 */
const sought = new SvelteMap<ItemId, "asking" | "gone">();

function seek(ids: readonly (ItemId | undefined)[]): void {
  const wanted = [
    ...new Set(ids.filter((id): id is ItemId => id !== undefined)),
  ].filter((id) => !sought.has(id));
  if (wanted.length === 0) return;

  for (const id of wanted) sought.set(id, "asking");
  client.hold(wanted).then(
    (gone) => {
      for (const id of wanted) {
        if (gone.includes(id)) sought.set(id, "gone");
        else sought.delete(id);
      }
    },
    () => {
      for (const id of wanted) sought.delete(id);
    },
  );
}

const subjects = (actions: readonly Action[]) =>
  actions.map((action) => action.subject);

/**
 * Every entry of each batch drawn, read by the batch, so a group counts what
 * came of it wherever its entries fell. A read that failed is asked again with
 * the next read that names the batch, the pool coming back, or the group
 * being opened.
 */
const wholes = new SvelteMap<string, readonly Action[] | "asking" | "failed">();

/** What the watcher brought for a batch while it was being read. */
const early = new SvelteMap<string, Action[]>();

/** Whether a batch is drawn as one row: not where the reading is narrowed to an item or to one batch. */
const grouping = () => item === undefined && batch === undefined;

async function wholeOf(id: string, mine: number): Promise<void> {
  wholes.set(id, "asking");
  const read: Action[] = [];
  try {
    let after: ActionPosition | undefined;
    do {
      const page = await client.actions.read({
        order: "oldest-first",
        batch: id,
        ...(after === undefined ? {} : { after }),
      });
      if (mine !== walking) return;
      read.push(...page.values);
      after = page.after;
    } while (after !== undefined);
    wholes.set(id, joined(read, early.get(id) ?? []));
  } catch {
    if (mine === walking) wholes.set(id, "failed");
  } finally {
    if (mine === walking) early.delete(id);
  }
}

function known(id: string): boolean {
  const held = wholes.get(id);
  return held !== undefined && held !== "failed";
}

function complete(actions: readonly Action[]): void {
  const wanted = new Set(
    batch !== undefined
      ? [batch]
      : grouping()
        ? actions.flatMap((one) => (one.batch === undefined ? [] : [one.batch]))
        : [],
  );
  for (const id of wanted) {
    if (!known(id)) void wholeOf(id, walking);
  }
}

/** Whether anything has ever asked. Plain, so no effect can take a dependency on it. */
let asked = false;

/**
 * A duplicate id is a keyed block crashing the whole surface, which is the
 * worst thing a log can do to somebody trying to work out what went wrong.
 */
function joined(
  held: readonly Action[],
  arriving: readonly Action[],
): readonly Action[] {
  const seen = new Set(held.map((action) => action.id));
  return [...held, ...arriving.filter((action) => !seen.has(action.id))];
}

/** The same, at the head: what has happened since the page was read. */
function ahead(
  held: readonly Action[],
  arriving: readonly Action[],
): readonly Action[] {
  const seen = new Set(held.map((action) => action.id));
  return [...arriving.filter((action) => !seen.has(action.id)), ...held];
}

async function walk(from: ActionPosition | undefined): Promise<void> {
  const mine = walking;
  loading = true;
  refused = undefined;
  failed = false;

  try {
    const page = await client.actions.read({
      order,
      ...(item === undefined ? {} : { item }),
      ...(batch === undefined ? {} : { batch }),
      ...(kinds === undefined ? {} : { kinds }),
      ...(from === undefined ? {} : { after: from }),
    });
    if (mine !== walking) return;

    const drawn = page.values.filter((action) => drawable(action.kind));
    rows = from === undefined ? drawn : joined(rows, drawn);
    seek(subjects(drawn));
    // The batch read whole already, where one page held it and no kind narrowed it.
    if (
      batch !== undefined &&
      from === undefined &&
      kinds === undefined &&
      page.after === undefined
    ) {
      wholes.set(batch, page.values);
    }
    complete(drawn);
    after = page.after;
    more = page.after !== undefined;
    answered = true;
  } catch (error) {
    // A pool that never answered is not a refusal, and the chrome says
    // "offline" for the whole shell rather than every surface saying it again.
    if (mine === walking) failed = true;
    if (mine === walking && !(error instanceof Unreachable)) {
      refused = saidBy(error);
    }
  } finally {
    if (mine === walking) loading = false;
  }
}

function sameKinds(
  a: readonly ActionKind[] | undefined,
  b: readonly ActionKind[] | undefined,
): boolean {
  if (a === undefined || b === undefined) return a === b;
  return a.length === b.length && a.every((kind) => b.includes(kind));
}

/** Walks from the start: a position belongs to the order and the filter that made it. */
function restart(
  wanted: Order,
  subject: ItemId | undefined,
  narrowed: readonly ActionKind[] | undefined,
  one: string | undefined,
  asking: boolean,
): void {
  walking += 1;
  chosen = asking;
  asked = true;
  order = wanted;
  item = subject;
  kinds = narrowed;
  batch = one;
  rows = [];
  heard.clear();
  wholes.clear();
  early.clear();
  after = undefined;
  more = false;
  answered = false;
  seek([subject]);
  void walk(undefined);
}

export const log = {
  get order() {
    return order;
  },
  get item() {
    return item;
  },
  get batch() {
    return batch;
  },
  /** Whether a batch is drawn as one row in this reading. */
  get grouping() {
    return grouping();
  },
  get kinds() {
    return kinds;
  },
  get rows() {
    return rows;
  },
  get more() {
    return more;
  },
  get loading() {
    return loading;
  },
  /** A reading the person turned to — a view, an order, a subject — not yet answered. */
  get turning() {
    return chosen && loading && !answered;
  },
  get failed() {
    return failed;
  },
  get refused() {
    return refused;
  },
  /** Nothing has happened, as against nothing has been read. */
  get quiet() {
    return answered && rows.length === 0;
  },
  get shown() {
    return rows.length;
  },
  /** Where a subject the cache did not hold stands: being read, or gone from the pool. */
  sought(id: ItemId): "asking" | "gone" | undefined {
    return sought.get(id);
  },
  /** Every entry a batch wrote, once read; `asking` while it is being read. */
  whole(id: string): readonly Action[] | "asking" | "failed" | undefined {
    return wholes.get(id);
  },
  /** Whether a row arrived from the watcher rather than with a read. */
  heard(id: Action["id"]): boolean {
    return heard.has(id);
  },

  /**
   * Reads the log as the URL names it. A page already answered for that reading
   * is kept — coming back to a surface is not a reason to throw away a long
   * walk — but a read that failed is not a page, so re-entering asks again.
   * Come to `fromStart` rather than back to, it is read from its first page.
   */
  reading(
    wanted: Order,
    subject: ItemId | undefined,
    narrowed?: readonly ActionKind[],
    one?: string,
    fromStart = false,
  ): void {
    const same =
      wanted === order &&
      subject === item &&
      one === batch &&
      sameKinds(narrowed, kinds);
    const kept = fromStart ? loading && !answered : answered || loading;
    if (same && kept) return;
    restart(wanted, subject, narrowed, one, true);
  },

  /**
   * What the pool has done since, put at the head of what is drawn. The watcher
   * asks on its own tempo for the status line to speak from, and this is the same
   * news read as a page — so a log left open stops being a photograph of the
   * moment it was opened.
   *
   * **Newest-first only.** Read the other way the page starts at the oldest
   * entry and what just happened belongs past the end of a walk nobody has
   * finished; putting it under page one would place it beside entries from
   * months before it. Read the other way round, the walk is what brings it.
   */
  arrived(actions: readonly Action[]): void {
    // A batch is counted whole in either order.
    for (const action of actions) {
      if (action.batch === undefined) continue;
      const whole = wholes.get(action.batch);
      if (Array.isArray(whole)) {
        wholes.set(action.batch, joined(whole, [action]));
      } else if (whole === "asking") {
        early.set(action.batch, [...(early.get(action.batch) ?? []), action]);
      }
    }

    if (!answered || order !== "newest-first") return;

    const wanted = actions.filter(
      (action) =>
        drawable(action.kind) &&
        (item === undefined || action.subject === item) &&
        (batch === undefined || action.batch === batch) &&
        (kinds === undefined || kinds.includes(action.kind)),
    );
    if (wanted.length === 0) return;

    for (const action of wanted) {
      if (!rows.some((one) => one.id === action.id)) heard.add(action.id);
    }
    rows = ahead(rows, [...wanted].reverse());
    seek(subjects(wanted));
    complete(wanted);
  },

  /**
   * More happened than one read answers, so what arrived is not what is
   * missing and the page is read again from the top.
   *
   * **Newest-first only, on the same rule.** Oldest-first the walk starts at
   * the oldest entry and grows towards the news, so nothing it holds went
   * stale — and throwing away ten walked pages to put somebody back at the
   * oldest entry is the reading this rule exists to protect.
   */
  raced(): void {
    if (!answered || order !== "newest-first") return;

    restart(order, item, kinds, batch, false);
  },

  /**
   * Asks again where the last read left nothing. The client re-reads the feed
   * and the queue when the pool comes back into reach; this surface holds no
   * cache for it to keep, so it has to ask for itself or stay blank.
   */
  again(): void {
    if (asked && !answered && !loading) {
      restart(order, item, kinds, batch, false);
    } else if (answered) {
      complete(rows);
    }
  },

  /** A group opened: its entries drawn, and read again where the last read failed. */
  opening(id: string): void {
    const whole = wholes.get(id);
    if (Array.isArray(whole)) seek(subjects(whole));
    else if (whole === "failed") void wholeOf(id, walking);
  },

  /**
   * Turned around by the control, which has to say so rather than write the URL
   * and leave this to notice: `replaceState` moves the address bar without
   * assigning `page.url`, so nothing here can be driven by reading it back.
   */
  turn(wanted: Order): void {
    restart(wanted, item, kinds, batch, true);
  },

  next(): void {
    if (!loading && after !== undefined) void walk(after);
  },

  /**
   * These rows are the pool's, held here because the client holds no page for
   * them — so a sign-out drops them with everything else it cached.
   */
  forget(): void {
    walking += 1;
    asked = false;
    loading = false;
    order = "newest-first";
    item = undefined;
    batch = undefined;
    kinds = undefined;
    rows = [];
    heard.clear();
    sought.clear();
    wholes.clear();
    early.clear();
    chosen = false;
    after = undefined;
    more = false;
    answered = false;
    refused = undefined;
    failed = false;
  },
};
