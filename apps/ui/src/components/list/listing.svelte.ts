import { onMount, tick, untrack } from "svelte";

import { replaceState } from "$app/navigation";
import { page } from "$app/state";

import {
  filterSize,
  isWhole,
  PAGE,
  type Item,
  type Key,
  type ListState,
  type Order,
} from "@notemap/client";

import { anchored } from "$lib/motion/anchored.svelte";
import { cameBack } from "$lib/list/arrival";
import { batched } from "$lib/batch/batched.svelte";
import { client } from "$lib/client/client";
import { cancelling } from "$lib/command/cancelling";
import type { Command } from "$lib/command/command";
import { commandsFor, whileEditing } from "$lib/command/item";
import { listCommands, markCommands } from "$lib/command/list";
import { orderCommand } from "$lib/command/order";
import { publish } from "$lib/command/stack.svelte";
import { headedAtFor, headed as headedBy } from "$lib/time/headed";
import { today } from "$lib/time/today.svelte";
import { clearingSaid, placeKey } from "$lib/list/filter";
import { filtering } from "$lib/list/filtering.svelte";
import { besideTaken, heldIn } from "$lib/list/held";
import { leave } from "$lib/frame/leaving.svelte";
import {
  Marking,
  PLAINLY,
  picked,
  type Picked,
} from "$lib/batch/marking.svelte";
import { moving } from "$lib/motion/moving.svelte";
import { observed } from "$lib/client/observed.svelte";
import { readPast } from "$lib/list/paging";
import { quick } from "$lib/routing/quicking.svelte";
import { reachable } from "$lib/client/reachable.svelte";
import { refusalIn } from "$lib/list/refusal";
import { shownFirst } from "$lib/motion/shown.svelte";
import { remember, viewFor, withView, type View } from "$lib/list/view";

import { searching } from "$components/frame/searching.svelte";
import { itemHref } from "$components/item/href";

type Watched<T> = {
  subscribe(next: (value: T) => void): { unsubscribe(): void };
};

/** What a key reaches into on a drawn row. */
export type DrawnRow = {
  reveal(): void;
  edit(): void;
  tag(): void;
  manual(): void;
  isEditing(): boolean;
};

export type Listing = ReturnType<typeof listing>;

/** The row each surface was left with selected, put back when it is come back to. */
const left: { queue?: string; feed?: string } = {};

/**
 * A queue or a feed as a list a person walks, selects in, and marks for a
 * batch. The surface says which rows its list holds; the selected row is held
 * where it stood until the selection leaves it. Called while a component is
 * being set up, whose lifetime its effects share.
 */
export function listing(of: {
  readonly surface: "queue" | "feed";
  readonly list: Watched<ListState>;
  readonly load: () => Promise<void>;
  /** The rows the surface draws before the selected row is held in them. */
  readonly live?: (list: ListState) => readonly Item[];
  /** Walking up off the first row, or from nothing: whether the surface took the step. */
  readonly ontop?: (from: string | undefined) => boolean;
  /** `enter` with no row selected: whether the surface took it. */
  readonly onenter?: () => boolean;
  /** What the surface offers beside a list's own. */
  readonly also?: () => readonly Command[];
  /** Nothing is selected any more. */
  readonly ondeselect?: () => void;
}) {
  const state = observed(of.list);
  const list = $derived(state.current);
  const pool = reachable();

  // Come back to, the list stands as it was left; come to, it starts at the top.
  const back = cameBack();
  if (!back) delete left[of.surface];

  let selected = $state<string | undefined>(
    back ? left[of.surface] : undefined,
  );
  $effect(() => {
    left[of.surface] = selected;
  });

  /** Where the selected row last stood, in the reading it stood in. */
  let stood = $state<
    { id: string; at: number; order: Order; by: Key } | undefined
  >(undefined);

  function stoodHere(): number | undefined {
    const was = untrack(() => stood);
    return was !== undefined &&
      was.id === selected &&
      was.order === list.order &&
      was.by === list.by
      ? was.at
      : undefined;
  }

  /** The selected row's own copy, which outlives its place on the list. */
  let copy = $state.raw<Item | undefined>(undefined);
  $effect.pre(() => {
    const id = selected;
    if (id === undefined) {
      copy = undefined;
      return;
    }
    const watching = client.held(id).subscribe((item) => (copy = item));
    return () => watching.unsubscribe();
  });

  const rows = $derived(
    heldIn(of.live?.(list) ?? list.items, {
      selected,
      copy: copy?.id === selected ? copy : undefined,
      stood: stoodHere(),
      order: list.order,
      by: list.by,
    }),
  );

  // A selected row the client no longer holds at all is gone for good. The
  // selection moves to the row that took its place rather than leaving
  // nothing selected and the next `j` at the top.
  $effect(() => {
    const id = selected;
    const at = rows.findIndex((row) => row.id === id);
    if (at !== -1) {
      // Only the list's own place for it: one this surface chose for a held
      // row would outlive a read that has not landed yet.
      if (!list.items.some((row) => row.id === id)) return;
      // A row moved by its own decision keeps the place it was selected at.
      if (list.by === "processed" && stoodHere() !== undefined) return;
      stood = { id: id!, at, order: list.order, by: list.by };
      return;
    }
    if (id === undefined || rows.length === 0) return;
    const place = stoodHere();
    if (place === undefined) return;
    selected = rows[Math.min(place, rows.length - 1)]?.id;
  });

  /** The rows marked for a batch, which any number may be. */
  const marking = new Marking();
  const batch = batched(
    marking,
    () => rows,
    // A batch holds nothing: the selection steps off the rows it takes, so
    // none of them is held where it stood.
    (items) => {
      if (selected === undefined || !items.includes(selected)) return;
      const next = besideTaken(
        rows.map((row) => row.id),
        selected,
        items,
      );
      if (next === undefined) deselect();
      else selected = next;
    },
  );

  // A marked row the list no longer draws is no longer one a batch could reach.
  $effect(() => {
    const ids = rows.map((row) => row.id);
    untrack(() => marking.keepOnly(ids));
  });

  /** Going back and forward moves through the views a filter was taken from. */
  let view = $derived<View>(viewFor(page.url));

  const reading = filtering(
    of.surface,
    () => ({ view, order: list.order }),
    () => deselect(),
  );

  /** Each row as drawn, so a key can reach into the one that is selected. */
  const drawn = $state<Record<string, DrawnRow | undefined>>({});
  /** The index and the filter panel, as drawn. */
  const index = $state<{ at?: { reveal(id: string): void } }>({});
  const panel = $state<{ at?: { show(): Promise<void> } }>({});

  const current = $derived(rows.find((row) => row.id === selected));
  const headedAt = $derived(headedAtFor(list.by));
  const headed = $derived(headedBy(rows, today.now, headedAt, (row) => row.id));
  const refused = $derived(refusalIn(list));

  /**
   * Whether there is more is what the pool's first page answers, so rows drawn
   * from the cache while it is read are offered nothing past them.
   */
  const footed = $derived(
    list.more && !(list.fromCache && list.loading && list.items.length > 0),
  );

  const moved = moving({
    loading: () => list.loading,
    through: () =>
      `${list.order} ${list.by} ${placeKey(of.surface, list.filter)}`,
    count: () => list.items.length,
    answered: () =>
      !list.loading && !list.fromCache && list.failure === undefined,
  });

  const shown = shownFirst(untrack(() => rows.length) > PAGE);
  const motion = anchored(() => rows.map((row) => row.id), moved);

  onMount(() => {
    void (async () => {
      await reading.arrive(!back);
      await shown.drawn;
      reading.drawn(back);
    })();
  });

  function deselect() {
    selected = undefined;
    stood = undefined;
    of.ondeselect?.();
  }

  function select(id: string, how: Picked = PLAINLY) {
    leave(() => {
      const marked = picked(
        marking,
        rows.map((row) => row.id),
        id,
        how,
        selected,
      );
      // Letting go of the last mark ends the mode with nothing selected,
      // rather than leaving the row it ended on selected with its strip.
      if (marked !== undefined && !marking.on) deselect();
      else if (marked !== undefined) selected = marked;
      else if (selected === id) deselect();
      else selected = id;
    });
  }

  function reveal(id: string) {
    drawn[id]?.reveal();
    index.at?.reveal(id);
  }

  /**
   * Moves the selection one row along, and brings it into view. Past the last
   * row held it reads the next page first.
   */
  async function walk(step: 1 | -1) {
    if (rows.length === 0) return;
    const from = selected;
    if (step === -1 && of.ontop !== undefined) {
      const top = from === undefined || rows[0]?.id === from;
      if (top && of.ontop(from)) return;
    }
    const last = () => rows.at(-1)?.id === from;
    if (step === 1 && from !== undefined && last() && pool.yes) {
      await readPast(of.list, of.load, () => selected === from && last());
      // Somebody moved on, or let go, while the page was read.
      if (selected !== from) return;
    }
    const at = rows.findIndex((row) => row.id === selected);
    const next =
      at === -1
        ? step === 1
          ? 0
          : rows.length - 1
        : Math.min(Math.max(at + step, 0), rows.length - 1);
    const row = rows[next];
    if (row === undefined) return;
    selected = row.id;
    void tick().then(() => reveal(row.id));
  }

  /** Marks the selected row and the one a step along, so a held `shift` walks a range. */
  async function extend(step: 1 | -1) {
    if (selected !== undefined) marking.mark(selected);
    await walk(step);
    if (selected !== undefined) marking.mark(selected);
  }

  function process(id: string) {
    quick.open(id);
  }

  function read(wanted: View) {
    view = wanted;
    remember(wanted);
    replaceState(withView(page.url, wanted), {});
  }

  const commands = $derived(
    current === undefined
      ? []
      : commandsFor(current, {
          revises: of.surface === "feed",
          address: itemHref(current.id),
          offline: !pool.yes,
          onprocess: () => process(current.id),
          onedit: () => drawn[current.id]?.edit(),
          tag: () => drawn[current.id]?.tag(),
          manual: () => {
            const row = drawn[current.id];
            if (row === undefined) quick.manual(current.id);
            else row.manual();
          },
        }),
  );

  /** What a key reaches on the selected row: its tags alone while it is being edited. */
  function reached(): readonly Command[] {
    return current !== undefined && drawn[current.id]?.isEditing() === true
      ? whileEditing(commands)
      : commands;
  }

  /** The selected row's route, while it can still be taken back. */
  const cancel = $derived(
    current === undefined || !pool.yes ? undefined : cancelling(current),
  );

  /** Back to the whole list, while anything narrows it. */
  const clearing = $derived<Command | undefined>(
    isWhole(list.filter)
      ? undefined
      : {
          id: "clear-filters",
          label: clearingSaid(list.filter),
          run: () => reading.clear(),
        },
  );

  publish(() => [
    ...listCommands({
      ondown: () => leave(() => void walk(1)),
      onup: () => leave(() => void walk(-1)),
      onselect: () => {
        if (marking.on) {
          if (current !== undefined) marking.toggle(current.id);
        } else if (current !== undefined) {
          if (drawn[current.id]?.isEditing() !== true) process(current.id);
        } else if (of.onenter?.() !== true) void walk(1);
      },
      onback: () => leave(() => (marking.on ? marking.clear() : deselect())),
    }),
    ...markCommands({
      selected: current?.id,
      marking,
      onextend: (step) => leave(() => void extend(step)),
    }),
    // Nothing one row is given is offered while many are marked.
    ...(marking.on ? [] : reached()),
    ...(marking.on || cancel === undefined ? [] : [cancel]),
    {
      id: "filter",
      count: filterSize(reading.filter),
      run: () => void panel.at?.show(),
    },
    ...(clearing === undefined ? [] : [clearing]),
    {
      id: "search",
      field: { words: reading.words, onsearch: reading.search },
      run: () => searching.focus(),
    },
    {
      id: "view",
      label: view === "timeline" ? "Show as index" : "Show as timeline",
      run: () => read(view === "timeline" ? "index" : "timeline"),
    },
    orderCommand(of.surface, {
      order: list.order,
      by: list.by,
      reading: list.loading,
    }),
    ...(of.also?.() ?? []),
  ]);

  return {
    get list(): ListState {
      return list;
    },
    get rows(): readonly Item[] {
      return rows;
    },
    get headed() {
      return headed;
    },
    get headedAt() {
      return headedAt;
    },
    get selected(): string | undefined {
      return selected;
    },
    get current(): Item | undefined {
      return current;
    },
    get clearing(): Command | undefined {
      return clearing;
    },
    get view(): View {
      return view;
    },
    get refused() {
      return refused;
    },
    get footed(): boolean {
      return footed;
    },
    get offline(): boolean {
      return !pool.yes;
    },
    surface: of.surface,
    marking,
    batch,
    reading,
    shown,
    motion,
    drawn,
    index,
    panel,
    select,
    deselect,
    reveal,
    process,
    read,
    load: of.load,
  };
}
