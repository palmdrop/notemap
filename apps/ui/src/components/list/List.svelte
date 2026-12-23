<script lang="ts">
  import type { Snippet } from "svelte";

  import type { Item } from "@notemap/client";

  import Confirming from "$components/batch/Confirming.svelte";
  import Marked from "$components/batch/Marked.svelte";
  import Row from "$components/item/Row.svelte";
  import Skeleton from "$components/primitives/marks/Skeleton.svelte";
  import Heading from "$components/primitives/register/Heading.svelte";
  import More from "$components/primitives/register/More.svelte";
  import Refused from "$components/primitives/register/Refused.svelte";
  import Register from "$components/primitives/register/Register.svelte";
  import Index from "$components/queue/Index.svelte";
  import FilterPanel from "$components/tags/FilterPanel.svelte";
  import type { Drawn } from "$lib/time/headed";
  import type { Firing } from "$lib/routing/firings.svelte";
  import { pending } from "$lib/client/pending.svelte";

  import type { Listing } from "./listing.svelte";

  let {
    listing,
    shelves = false,
    firings,
    head,
    after,
    empty,
  }: {
    listing: Listing;
    /** Index lines stand open on a swipe. */
    shelves?: boolean;
    firings?: (id: string) => readonly Firing[];
    /** Said above the rows, in either view. */
    head?: Snippet;
    /** Rows the surface keeps apart from its list. */
    after?: Snippet;
    /** Said in the register in place of the rows, the index not drawn. */
    empty?: Snippet;
  } = $props();

  const undrained = pending();

  const list = $derived(listing.list);
  const rows = $derived(listing.rows);
  const marking = $derived(listing.marking);
  const batch = $derived(listing.batch);
  const motion = $derived(listing.motion);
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
  bind:this={listing.panel.at}
  surface={listing.surface}
  filter={listing.reading.filter}
  view={listing.view}
  onview={listing.read}
  ontoggle={listing.reading.toggle}
  onclear={listing.reading.clear}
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

{#snippet heading(one: Extract<Drawn<Item>, { kind: "heading" }>)}
  <Heading
    heading={one.heading}
    count={one.count}
    leads={listing.refused === undefined && one.key === listing.headed[0]?.key}
    {motion}
  />
{/snippet}

{#snippet entry(one: Extract<Drawn<Item>, { kind: "row" }>)}
  {@render whole(one.row, one.opens, one.dated, motion)}
{/snippet}

{#snippet whole(
  item: Item,
  opens: boolean,
  dated: boolean,
  motion: { readonly still: boolean } | undefined,
)}
  <Row
    {motion}
    bind:this={listing.drawn[item.id]}
    {item}
    surface={listing.surface}
    filter={list.filter.tags}
    terms={list.filter.words}
    selected={!marking.on && listing.selected === item.id}
    marked={marking.has(item.id)}
    cursor={marking.on && listing.selected === item.id}
    marking={marking.on}
    onbatch={(action) => batch.do(action)}
    offline={listing.offline}
    pendingSince={undrained.since(item.id)}
    firings={firings?.(item.id)}
    {opens}
    {dated}
    onselect={(how) => listing.select(item.id, how)}
    onprocess={marking.on ? undefined : () => listing.process(item.id)}
  />
{/snippet}

<!-- Opened in the index, the row grows out of its line rather than sliding in. -->
{#snippet opened(item: Item, opens: boolean, dated: boolean)}
  {@render whole(item, opens, dated, undefined)}
{/snippet}

{@render head?.()}

{#if listing.view === "index" && empty === undefined}
  {#if listing.refused !== undefined}
    <Register
      ><Refused surface={listing.surface} refused={listing.refused} /></Register
    >
  {/if}

  {#if after !== undefined}
    <Register>{@render after()}</Register>
  {/if}

  {#if !listing.shown.ready}
    <Skeleton shape="lines" />
  {:else}
    <Index
      {motion}
      bind:this={listing.index.at}
      headedAt={listing.headedAt}
      leads={listing.refused === undefined}
      items={rows}
      selected={marking.on ? undefined : listing.selected}
      cursor={marking.on ? listing.selected : undefined}
      open={opened}
      marked={(id) => marking.has(id)}
      marking={marking.on}
      onselect={listing.select}
      {shelves}
      offline={listing.offline}
      terms={list.filter.words}
      onprocess={(id) => {
        if (!marking.on) listing.process(id);
      }}
    />
  {/if}

  {#if listing.footed && listing.shown.ready}
    <More
      loading={list.loading}
      first={rows.length === 0}
      answered={!list.fromCache}
      view="lines"
      shown={rows.length}
      offline={listing.offline}
      failed={list.failure !== undefined}
      onmore={() => void listing.load()}
    />
  {/if}
{:else}
  <Register>
    {#if listing.refused !== undefined}
      <Refused surface={listing.surface} refused={listing.refused} />
    {/if}

    {@render empty?.()}

    {#if !listing.shown.ready}
      <Skeleton shape="rows" />
    {:else}
      {#each listing.headed as one (one.key)}
        <!-- Not an `{#if}`: that would be the block the transitions belong to,
             and they would play only when it turned, never as a row comes or
             goes. A render is transparent to them. -->
        {@render (one.kind === "heading" ? heading : entry)(one as never)}
      {/each}
    {/if}

    {@render after?.()}

    {#if listing.footed && listing.shown.ready}
      <More
        loading={list.loading}
        first={rows.length === 0}
        answered={!list.fromCache}
        shown={rows.length}
        offline={listing.offline}
        failed={list.failure !== undefined}
        onmore={() => void listing.load()}
      />
    {/if}
  </Register>
{/if}
