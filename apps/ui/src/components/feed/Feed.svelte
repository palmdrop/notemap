<script lang="ts">
  import { quick } from "$lib/quicking.svelte";
  import { onMount, tick, untrack } from "svelte";

  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";

  import {
    filterSize,
    isWhole,
    type Item,
    type Key,
    type Order as End,
    PAGE,
  } from "@notemap/client";

  import Row from "$components/item/Row.svelte";
  import Index from "$components/queue/Index.svelte";
  import Body from "$components/primitives/register/Body.svelte";
  import More from "$components/primitives/register/More.svelte";
  import Refused from "$components/primitives/register/Refused.svelte";
  import Day from "$components/primitives/register/Day.svelte";
  import Rail from "$components/primitives/register/Rail.svelte";
  import Register from "$components/primitives/register/Register.svelte";
  import Prose from "$components/primitives/text/Prose.svelte";
  import Skeleton from "$components/primitives/marks/Skeleton.svelte";
  import ClearFilters from "$components/tags/ClearFilters.svelte";
  import FilterPanel from "$components/tags/FilterPanel.svelte";
  import { searching } from "$components/frame/searching.svelte";
  import { itemHref } from "$components/item/href";
  import { client } from "$lib/client";
  import type { Command } from "$lib/command/command";
  import { commandsFor, whileEditing } from "$lib/command/item";
  import { listCommands, markCommands } from "$lib/command/list";
  import { publish } from "$lib/command/stack.svelte";
  import { byDay, dayAtFor, type Drawn } from "$lib/days";
  import { filtering } from "$lib/filtering.svelte";
  import { placeOf } from "$lib/held";
  import { leave } from "$lib/leaving.svelte";
  import { Marking, PLAINLY, picked, type Picked } from "$lib/marking.svelte";
  import { batched } from "$lib/batched.svelte";
  import Confirming from "$components/batch/Confirming.svelte";
  import Marked from "$components/batch/Marked.svelte";
  import { anchored } from "$lib/anchored.svelte";
  import { cameBack } from "$lib/arrival";
  import { shownFirst } from "$lib/shown.svelte";
  import { moving } from "$lib/moving.svelte";
  import { readPast } from "$lib/paging";
  import { pending } from "$lib/pending.svelte";
  import { reachable } from "$lib/reachable.svelte";
  import { refusalIn } from "$lib/refusal";
  import { nameOf } from "$lib/destinations";
  import { NOTHING_CAPTURED, nothingMatches } from "$lib/said";
  import { remember, viewFor, withView, type View } from "$lib/view";

  const SURFACE = "feed";

  const feed = client.feed;
  const pool = reachable();
  const undrained = pending();

  /** One row is selected at a time, as on the queue: it is the same row. */
  let selected = $state<string | undefined>(undefined);

  /** The rows marked for a batch, which any number may be. */
  const marking = new Marking();
  const batch = batched(marking, () => rows);
  /** Going back and forward moves through the views a filter was taken from. */
  let view = $derived<View>(viewFor(page.url));

  const reading = filtering(
    SURFACE,
    () => ({ view, order: $feed.order }),
    () => (selected = undefined),
  );

  /** Each row as drawn, so a key can reach into the one that is selected. */
  let drawn = $state<Record<string, Row | undefined>>({});
  let index = $state<Index | undefined>(undefined);
  let filterPanel = $state<FilterPanel | undefined>(undefined);

  const refused = $derived(refusalIn($feed));

  /**
   * Whether there is more is what the pool's first page answers, so rows drawn
   * from the cache while it is read are offered nothing past them.
   */
  const footed = $derived(
    $feed.more && !($feed.fromCache && $feed.loading && $feed.items.length > 0),
  );

  const moved = moving(
    () => $feed.loading,
    () => $feed.items.length,
    () => !$feed.loading && !$feed.fromCache && $feed.failure === undefined,
  );

  const bare = $derived(
    !$feed.loading &&
      !$feed.fromCache &&
      $feed.failure === undefined &&
      $feed.items.length === 0,
  );

  // Come back to, the feed stands as it was left; come to, it starts at the top.
  const back = cameBack();

  onMount(() => {
    void (async () => {
      await reading.arrive(!back);
      await shown.drawn;
      reading.drawn(back);
    })();
  });

  function select(id: string, how: Picked = PLAINLY) {
    leave(() => {
      const marked = picked(
        marking,
        rows.map((row) => row.id),
        id,
        how,
        selected,
      );
      // Letting go of the last mark ends the mode with nothing selected.
      selected =
        marked !== undefined && !marking.on
          ? undefined
          : (marked ?? (selected === id ? undefined : id));
    });
  }

  /** Where a row last stood while selected, in the reading it stood in. */
  let stood = $state<
    { id: string; at: number; order: End; by: Key } | undefined
  >(undefined);

  function stoodHere(): number | undefined {
    const was = untrack(() => stood);
    return was !== undefined &&
      was.id === selected &&
      was.order === $feed.order &&
      was.by === $feed.by
      ? was.at
      : undefined;
  }

  /** The selected row's own copy, which outlives its place on a filtered feed. */
  const heldRow = $derived(client.held(selected ?? ""));

  /**
   * Nothing leaves the whole feed, but a row whose filter tag is taken off
   * leaves a filtered one, and is held where it stood until the selection
   * leaves it, as a decision's row is on the queue.
   */
  const rows = $derived.by(() => {
    const live = $feed.items;
    const kept = $heldRow;
    if (selected === undefined || kept === undefined) return live;

    // Read by when rows were processed, a decision moves its own row; it waits where it
    // stood until the selection leaves it, as one leaving a list does.
    const at = live.findIndex((row) => row.id === selected);
    const was = stoodHere();
    if (at !== -1) {
      if ($feed.by !== "processed" || was === undefined || was === at)
        return live;
      const others = live.filter((row) => row.id !== selected);
      const place = Math.min(was, others.length);
      return [...others.slice(0, place), live[at]!, ...others.slice(place)];
    }

    const place = Math.min(
      was ?? placeOf(live, kept, $feed.order, $feed.by),
      live.length,
    );
    return [...live.slice(0, place), kept, ...live.slice(place)];
  });

  $effect(() => {
    const id = selected;
    const at = rows.findIndex((row) => row.id === id);
    // Only the feed's own place for it: one this surface chose for a held
    // row would outlive a read that has not landed yet.
    if (
      id === undefined ||
      at === -1 ||
      !$feed.items.some((row) => row.id === id)
    )
      return;
    // A row moved by its own decision keeps the place it was selected at.
    if ($feed.by === "processed" && stoodHere() !== undefined) return;
    stood = { id, at, order: $feed.order, by: $feed.by };
  });

  const current = $derived(rows.find((row) => row.id === selected));

  /** The rows as drawn: under a heading per day, where the reader reads by day. */
  const headed = $derived(byDay(rows, dayAtFor($feed.by)));

  const shown = shownFirst(untrack(() => rows.length) > PAGE);

  const motion = anchored(() => rows.map((row) => row.id), moved);

  function reveal(id: string) {
    drawn[id]?.reveal();
    index?.reveal(id);
  }

  /**
   * Moves the selection one row along, and brings it into view. Past the last
   * row held it reads the next page first.
   */
  async function walk(step: 1 | -1) {
    if (rows.length === 0) return;
    const from = selected;
    const last = () => rows.at(-1)?.id === from;
    if (step === 1 && from !== undefined && last() && pool.yes) {
      await readPast(
        feed,
        () => client.loadFeed(),
        () => selected === from && last(),
      );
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

  // A marked row a filter takes off the feed is no longer one a batch could reach.
  $effect(() => {
    const drawn = rows.map((row) => row.id);
    untrack(() => marking.keepOnly(drawn));
  });

  function process(item: Item) {
    quick.open(item.id);
  }

  function read(wanted: View) {
    view = wanted;
    remember(wanted);
    replaceState(withView(page.url, wanted), {});
  }

  // Built once and read twice, as on the queue: the row draws these as buttons
  // and a chord takes the same objects.
  const commands = $derived(
    current === undefined
      ? []
      : commandsFor(current, {
          revises: true,
          address: itemHref(current.id),
          offline: !pool.yes,
          onprocess: () => process(current),
          onedit: () => drawn[current.id]?.edit(),
          tag: () => drawn[current.id]?.tag(),
        }),
  );

  /** What a key reaches on the selected row: its tags alone while it is being edited. */
  function reached(): readonly Command[] {
    return current !== undefined && drawn[current.id]?.isEditing() === true
      ? whileEditing(commands)
      : commands;
  }

  // The same two the queue publishes: a register walks the same way whatever
  // it holds, and a row offers what it draws as buttons.
  publish(() => [
    ...listCommands({
      ondown: () => leave(() => void walk(1)),
      onup: () => leave(() => void walk(-1)),
      onselect: () => {
        if (marking.on) {
          if (current !== undefined) marking.toggle(current.id);
        } else if (current === undefined) void walk(1);
        else if (drawn[current.id]?.isEditing() !== true) process(current);
      },
      ondeselect: () =>
        leave(() => {
          if (marking.on) marking.clear();
          else selected = undefined;
        }),
    }),
    ...markCommands({
      selected: current?.id,
      marking,
      onextend: (step) => leave(() => void extend(step)),
      ontag: () => {
        if (current !== undefined) drawn[current.id]?.tag();
      },
    }),
    // Nothing one row is given is offered while many are marked.
    ...(marking.on ? [] : reached()),
    {
      id: "filter",
      label: "filter",
      count: filterSize(reading.filter),
      run: () => void filterPanel?.show(),
    },
    {
      id: "search",
      label: "search",
      field: { words: reading.words, onsearch: reading.search },
      run: () => searching.focus(),
    },
    {
      id: "view",
      label: "view",
      run: () => read(view === "timeline" ? "index" : "timeline"),
    },
  ]);
</script>

{#if marking.on}
  <Marked
    marked={rows.filter((row) => marking.has(row.id))}
    full={marking.full}
    onbatch={(action) => batch.do(action)}
    onall={() => {
      const ids = rows.map((row) => row.id);
      const last = ids.at(-1);
      if (last !== undefined) marking.range(ids, last, ids[0] ?? last);
    }}
    onclear={() => marking.clear()}
  />
{/if}

<FilterPanel
  bind:this={filterPanel}
  surface={SURFACE}
  filter={reading.filter}
  {view}
  onview={read}
  ontoggle={reading.toggle}
  onclear={reading.clear}
  shown={rows.length}
/>

{#if batch.asked !== undefined}
  {@const asked = batch.asked}
  <Confirming
    question={asked.question}
    by={asked.by}
    notes={asked.notes}
    verb={asked.action.kind === "archive" ? "Discard" : "Route"}
    alarm={asked.action.kind === "archive"}
    onanswer={(go) => void batch.answer(go)}
  />
{/if}

{#snippet heading(one: Extract<Drawn<Item>, { kind: "day" }>)}
  <Day
    at={one.at}
    count={one.count}
    leads={refused === undefined && one.key === headed[0]?.key}
    {motion}
  />
{/snippet}

{#snippet entry(one: Extract<Drawn<Item>, { kind: "row" }>)}
  {@render whole(one.row, one.opens, motion)}
{/snippet}

{#snippet whole(
  item: Item,
  opens: boolean,
  motion: { readonly still: boolean } | undefined,
)}
  <Row
    {motion}
    bind:this={drawn[item.id]}
    {item}
    surface="feed"
    filter={$feed.filter.tags}
    terms={$feed.filter.words}
    selected={!marking.on && selected === item.id}
    marked={marking.has(item.id)}
    cursor={marking.on && selected === item.id}
    marking={marking.on}
    onbatch={(action) => batch.do(action)}
    offline={!pool.yes}
    pending={undrained.has(item.id)}
    {opens}
    onselect={(how) => select(item.id, how)}
    onprocess={marking.on ? undefined : () => quick.open(item.id)}
  />
{/snippet}

<!-- Opened in the index, the row grows out of its line rather than sliding in. -->
{#snippet opened(item: Item, opens: boolean)}
  {@render whole(item, opens, undefined)}
{/snippet}

{#if view === "index" && !bare}
  {#if refused !== undefined}
    <Register><Refused surface="feed" {refused} /></Register>
  {/if}

  {#if !shown.ready}
    <Skeleton shape="lines" />
  {:else}
    <Index
      {motion}
      bind:this={index}
      dayAt={dayAtFor($feed.by)}
      leads={refused === undefined}
      items={rows}
      selected={marking.on ? undefined : selected}
      cursor={marking.on ? selected : undefined}
      open={opened}
      marked={(id) => marking.has(id)}
      marking={marking.on}
      onselect={select}
      offline={!pool.yes}
      onprocess={(id) => {
        if (!marking.on) quick.open(id);
      }}
    />
  {/if}

  {#if footed && shown.ready}
    <More
      loading={$feed.loading}
      first={rows.length === 0}
      answered={!$feed.fromCache}
      view="lines"
      shown={rows.length}
      offline={!pool.yes}
      failed={$feed.failure !== undefined}
      onmore={() => void client.loadFeed()}
    />
  {/if}
{:else}
  <Register>
    {#if refused !== undefined}
      <Refused surface="feed" {refused} />
    {/if}

    {#if bare}
      {#if isWhole($feed.filter)}
        <Rail>feed</Rail>
        <Body>
          <Prose text={NOTHING_CAPTURED} />
        </Body>
      {:else}
        <!-- Centred, with room above, as the queue's is. -->
        <div
          class="col-span-full flex flex-col items-center px-gutter pt-12 pb-6 text-center text-muted"
        >
          {nothingMatches($feed.filter, nameOf)}
          <ClearFilters filter={$feed.filter} onclick={reading.clear} />
        </div>
      {/if}
    {/if}

    {#if !shown.ready}
      <Skeleton shape="rows" />
    {:else}
      {#each headed as one (one.key)}
        <!-- Not an `{#if}`: that would be the block the transitions belong to,
             and they would play only when it turned, never as a row comes or
             goes. A render is transparent to them. -->
        {@render (one.kind === "day" ? heading : entry)(one as never)}
      {/each}
    {/if}

    {#if footed && shown.ready}
      <More
        loading={$feed.loading}
        first={rows.length === 0}
        answered={!$feed.fromCache}
        shown={rows.length}
        offline={!pool.yes}
        failed={$feed.failure !== undefined}
        onmore={() => void client.loadFeed()}
      />
    {/if}
  </Register>
{/if}
