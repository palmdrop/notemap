<script lang="ts">
  import type { Snippet } from "svelte";

  import type { Item } from "@notemap/client";

  import Day from "$components/primitives/register/Day.svelte";
  import Register from "$components/primitives/register/Register.svelte";
  import { isImage } from "$lib/capture/attachments";
  import { client } from "$lib/client/client";
  import { byDay as headed, plain } from "$lib/time/days";
  import { lineOf } from "$lib/item/excerpt";
  import type { Picked } from "$lib/batch/marking.svelte";
  import { bringIntoView, following, slide } from "$lib/motion/motion";
  import { triggeredBy } from "$lib/templates/templates";

  import IndexLine from "./IndexLine.svelte";

  /**
   * One line per item, for scanning rather than reading: the stamp, the first
   * words, the tags. Where more than half a day passed between two items the
   * list opens a gap — one fixed size, not proportional — so time passing is
   * read from the space. Read by day, a heading says that a day passed
   * instead, and a line keeps only its time. The selected line opens into
   * the whole row, drawn by the surface.
   */
  let {
    items,
    selected,
    byDay = true,
    dayAt,
    leads = false,
    motion,
    open,
    marked,
    marking = false,
    cursor,
    shelves = false,
    offline = false,
    terms,
    onselect,
    onprocess,
  }: {
    items: readonly Item[];
    selected: string | undefined;
    byDay?: boolean;
    /** The instant a line is headed by, where it is not its capture time. */
    dayAt?: (item: Item) => string;
    /** Straight under the list head, whose line the first heading then shares. */
    leads?: boolean;
    /** Whether the list's latest change is one a read brought; absent, nothing moves. */
    motion?: { readonly still: boolean };
    /** The selected item as a whole row. */
    open: Snippet<[Item, boolean]>;
    /** Whether a line is marked for a batch. */
    marked?: (id: string) => boolean;
    /** Lines are being marked. */
    marking?: boolean;
    /** The line the keys are on while lines are being marked. */
    cursor?: string;
    /** Whether a line swiped right stands open on Manual and Discard: the queue's do. */
    shelves?: boolean;
    offline?: boolean;
    /** The terms the surface is searched by, highlighted on each line. */
    terms?: readonly string[];
    onselect: (id: string, how: Picked) => void;
    onprocess: (id: string) => void;
  } = $props();

  const HALF_A_DAY = 12 * 60 * 60 * 1000;

  /** Null once a line has opened into its row, which brings itself into view. */
  let stamps = $state<Record<string, HTMLElement | null | undefined>>({});

  /** Brings a line into view, for the keys that walk the list. */
  export function reveal(id: string): void {
    const stamp = stamps[id];
    if (stamp !== undefined && stamp !== null) bringIntoView(stamp);
  }

  const lines = $derived(
    (byDay ? headed(items, dayAt) : plain(items)).map((one, at, all) => {
      if (one.kind === "day") return one;
      const item = one.row;
      const before = all[at - 1];
      return {
        kind: "line" as const,
        key: one.key,
        item,
        opens: one.opens,
        said: lineOf(client.says(item)) ?? whatItIs(item),
        gap:
          !byDay &&
          before?.kind === "row" &&
          Math.abs(
            Date.parse(item.createdAt) - Date.parse(before.row.createdAt),
          ) > HALF_A_DAY,
        tags: (item.tags ?? []).map((tag) => ({
          name: tag.name,
          fires: triggeredBy(tag.name) !== undefined,
        })),
      };
    }),
  );

  type Line = (typeof lines)[number];

  /** A capture with no words in it, said by what it holds instead. */
  function whatItIs(item: Item): string {
    const [first] = client.attachments(item);
    if (first === undefined) return item.payload.type;
    return first.filename ?? (isImage(first) ? "picture" : "attachment");
  }
</script>

{#snippet heading(line: Extract<Line, { kind: "day" }>)}
  <Day
    at={line.at}
    count={line.count}
    leads={leads && line.key === lines[0]?.key}
    {motion}
  />
{/snippet}

{#snippet entry(line: Extract<Line, { kind: "line" }>)}
  <!-- The line and the row it opens into are one entry, which grows and
       shrinks between the two rather than one sliding out as the other slides
       in. -->
  <div
    data-gap={line.gap ? "" : undefined}
    class="col-span-full grid grid-cols-subgrid"
    transition:slide={{ fade: true, still: motion?.still ?? true }}
    {@attach following}
  >
    <div
      class="col-span-full grid grid-cols-subgrid self-start {line.gap
        ? 'pt-[var(--spacing-gap-time)]'
        : ''}"
    >
      {#if selected === line.item.id}
        <!-- The register draws itself to the page's edges, as this list
             already does: the margin gives back what both would take. -->
        <div class="col-span-full mx-3.5 wide:mx-8">
          <Register>{@render open(line.item, line.opens)}</Register>
        </div>
      {:else}
        {@render said(line)}
      {/if}
    </div>
  </div>
{/snippet}

{#snippet said(line: Extract<Line, { kind: "line" }>)}
  <IndexLine
    item={line.item}
    said={line.said}
    tags={line.tags}
    selected={selected === line.item.id}
    marked={marked?.(line.item.id) ?? false}
    cursor={cursor === line.item.id}
    {byDay}
    {marking}
    {shelves}
    {offline}
    {terms}
    bind:stamp={stamps[line.item.id]}
    onselect={(how) => onselect(line.item.id, how)}
    onprocess={() => onprocess(line.item.id)}
  />
{/snippet}

<div
  class="-mx-3.5 grid grid-cols-[max-content_1fr_max-content] gap-x-4 max-wide:grid-cols-[max-content_1fr] wide:-mx-8"
>
  {#each lines as line (line.key)}
    <!-- Not an `{#if}`: that would be the block the transitions belong to,
         and they would play only when it turned, never as a line comes or
         goes. A render is transparent to them. -->
    {@render (line.kind === "day" ? heading : entry)(line as never)}
  {/each}
</div>
