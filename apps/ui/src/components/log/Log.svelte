<script lang="ts">
  import { SvelteMap } from "svelte/reactivity";

  import Day from "$components/primitives/register/Day.svelte";
  import { dayOf } from "$lib/time/stamp";
  import Box from "$components/primitives/blocks/Box.svelte";
  import { onMount, tick, untrack } from "svelte";

  import { PAGE, type Action } from "@notemap/client";

  import { itemHref } from "$components/item/href";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import Body from "$components/primitives/register/Body.svelte";
  import More from "$components/primitives/register/More.svelte";
  import Skeleton from "$components/primitives/marks/Skeleton.svelte";
  import Rail from "$components/primitives/register/Rail.svelte";
  import Register from "$components/primitives/register/Register.svelte";
  import StateWord from "$components/primitives/marks/StateWord.svelte";
  import { batchSaid, byKind, namesIn } from "$lib/log/batch-log";
  import { wordsFor } from "$lib/batch/batching";
  import { cameBack } from "$lib/list/arrival";
  import { client } from "$lib/client/client";
  import { log } from "$lib/log/log.svelte";
  import { duration } from "$lib/motion/motion";
  import { reachable } from "$lib/client/reachable.svelte";
  import { NOT_ALL_READ, NOTHING_LOGGED } from "$lib/status/said";
  import { shownFirst } from "$lib/motion/shown.svelte";

  import BatchRow from "./BatchRow.svelte";
  import { grouped } from "./groups";
  import { logHref } from "./href";
  import Says from "./Says.svelte";
  import LogRow from "./LogRow.svelte";
  import OutcomeRow from "./OutcomeRow.svelte";
  import Views from "./Views.svelte";

  const pool = reachable();

  /**
   * What is drawn. A reading turned to another holds the last one while it
   * fades out, rather than emptying for the frame a quick answer takes; the
   * answer then fades in. One slower than the fade finds the log emptied and
   * asking, as a read always did. Rows held from before this surface was drawn
   * are not held: they belong to a reading nobody is looking at.
   */
  let drawn = $state.raw<readonly Action[]>(untrack(() => log.rows));

  // Come to, the log is read again from its first page; only a walk come back
  // to is long enough to hold back.
  const shown = shownFirst(cameBack() && untrack(() => log.rows.length) > PAGE);
  let dim = $state(false);
  let fading: ReturnType<typeof setTimeout> | undefined;
  let entered = false;

  onMount(() => {
    void tick().then(() => (entered = true));
  });

  $effect(() => {
    const now = log.rows;
    const turning = log.turning;
    untrack(() => {
      if (fading !== undefined) return;
      if (!turning) {
        drawn = now;
        return;
      }
      if (!entered) {
        drawn = [];
        return;
      }
      if (drawn.length === 0) return;
      dim = true;
      fading = setTimeout(() => {
        fading = undefined;
        drawn = log.turning ? [] : log.rows;
        dim = false;
      }, duration("short"));
    });
  });

  $effect(() => () => clearTimeout(fading));

  const whole = (id: string) => {
    const held = log.whole(id);
    return Array.isArray(held) ? held : undefined;
  };

  const groups = $derived(
    grouped(drawn, {
      order: log.order,
      grouping: log.grouping,
      kinds: log.kinds,
      whole,
    }),
  );

  const rows = $derived(
    groups.map((row) => ({
      row,
      key: row.kind === "action" ? row.action.id : `batch:${row.id}`,
    })),
  );

  const templates = client.templates.all;
  const batches = client.batches;

  /** The batch the log is narrowed to, as this client made it, where it still holds the answer. */
  const made = $derived(
    log.batch === undefined ? undefined : $batches.get(log.batch),
  );

  const read = $derived(
    log.batch === undefined ? undefined : log.whole(log.batch),
  );

  /** The batch read whole where it was, and what the walk holds of it where that failed. */
  const said = $derived.by(() => {
    if (log.batch === undefined || read === "asking") return undefined;
    const entries = Array.isArray(read) ? read : log.rows;
    return batchSaid(entries, made, namesIn($templates)) ?? byKind(entries);
  });

  /** What the pool wrote nothing for: the items the batch refused, and those it left as they were. */
  const unlogged = $derived.by(() => {
    if (made?.outcomes === undefined) return [];
    const routing =
      (made.action.kind === "tag" &&
        namesIn($templates).trigger(made.action.tag) !== undefined) ||
      made.outcomes.some((one) => one.outcome === "reserved");
    const left = wordsFor(made.action, routing).already;
    return made.outcomes.flatMap((one) =>
      one.outcome === "refused"
        ? [{ id: one.id, word: "refused", fact: one.error.code, alarm: true }]
        : one.outcome === "skipped"
          ? [{ id: one.id, word: "skipped", fact: left, alarm: false }]
          : [],
    );
  });

  // A read that failed left nothing, and there is no cache to draw meanwhile.
  $effect(() => {
    if (pool.yes) untrack(() => log.again());
  });

  // The watcher is already asking on the shell's own tempo for the status line to
  // speak from. A log that did not listen to it was the one surface where
  // reading meant reloading.
  onMount(() => {
    const held = client.actions.watch().subscribe((since) => {
      // More happened than a page holds, so what arrived is not what is
      // missing: the whole reading is stale and asking again is the only
      // honest answer.
      if (since.more) log.raced();
      else log.arrived(since.actions);
    });

    return () => held.unsubscribe();
  });

  /** The rows that open a day, read in the log's order, with the day they open. */
  const heads = $derived.by(() => {
    const opening = new SvelteMap<string, { at: string; count: number }>();
    let day: string | undefined;
    let head: string | undefined;
    for (const { row, key } of rows) {
      const at = row.kind === "action" ? row.action.at : row.at;
      const today = dayOf(at);
      if (today !== day) {
        opening.set(key, { at, count: 0 });
        head = key;
      }
      const counting = head === undefined ? undefined : opening.get(head);
      if (counting !== undefined) counting.count += 1;
      day = today;
    }
    return opening;
  });
</script>

{#if log.item !== undefined}
  <!-- History: the log narrowed to one item, said above the head. -->
  <p
    class="-mx-3.5 flex flex-wrap items-center gap-3 border-b border-rule px-gutter py-3 wide:-mx-8"
  >
    <span class="font-display text-weekday lowercase">this item</span>
    <Says id={log.item} href={itemHref(log.item)} />
    <span class="ml-auto"
      ><Box href={logHref(log.order, { kinds: log.kinds })}>All of the log</Box
      ></span
    >
  </p>
{/if}

{#if log.batch !== undefined}
  <!-- The log narrowed to one batch, said above the head as history is. -->
  <p
    class="-mx-3.5 flex flex-wrap items-center gap-3 border-b border-rule px-gutter py-3 wide:-mx-8"
  >
    <span class="font-display text-weekday lowercase">this batch</span>
    {#if said === undefined && (read === "asking" || log.loading)}
      <Asking />
    {:else if said !== undefined}
      <span class={said.alarm === true ? "text-danger" : ""}>
        {said.what}
        {#if said.subject !== undefined}
          <span class="font-semibold">{said.subject}</span>
        {/if}
        {#if said.why !== undefined}
          <span class="ml-[2ch]">{said.why}</span>
        {/if}
      </span>
    {/if}
    {#if read === "failed"}
      <span class="ml-[2ch]">{NOT_ALL_READ}</span>
    {/if}
    <span class="ml-auto"
      ><Box href={logHref(log.order, { kinds: log.kinds })}>All of the log</Box
      ></span
    >
  </p>
{/if}

<Views />

<div
  class="transition-opacity duration-(--duration-short) ease-fade {dim
    ? 'opacity-0'
    : ''}"
>
  <Register>
    {#if log.quiet && drawn.length === 0 && unlogged.length === 0}
      <Rail>
        <div class="cleared"><StateWord word="quiet" inline /></div>
      </Rail>
      <Body>
        <div class="cleared">{NOTHING_LOGGED}</div>
      </Body>
    {/if}

    {#each unlogged as one (one.id)}
      <OutcomeRow
        subject={one.id}
        word={one.word}
        fact={one.fact}
        alarm={one.alarm}
      />
    {/each}

    <!-- The band says the day changed, so no gap opens under it. -->
    {#if !shown.ready}
      <Skeleton shape="rows" />
    {:else}
      {#each rows as { row, key } (key)}
        {@const head = heads.get(key)}
        {#if head !== undefined}
          <Day at={head.at} count={head.count} />
        {/if}
        {#if row.kind === "action"}
          <LogRow action={row.action} heard={log.heard(row.action.id)} />
        {:else}
          <BatchRow id={row.id} at={row.at} entries={row.entries} />
        {/if}
      {/each}
    {/if}

    {#if shown.ready && (log.more || (log.loading && rows.length === 0))}
      <More
        loading={log.loading}
        first={rows.length === 0}
        offline={!pool.yes}
        failed={log.failed}
        onmore={() => {
          log.next();
        }}
      />
    {/if}
  </Register>
</div>
