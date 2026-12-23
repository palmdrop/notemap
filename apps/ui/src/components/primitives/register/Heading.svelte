<script lang="ts">
  import type { Attachment } from "svelte/attachments";

  import type { Heading, Span } from "$lib/time/heading";
  import { slide } from "$lib/motion/motion";

  import { band, watch } from "./stuck.svelte";

  let {
    heading,
    count,
    leads = false,
    motion,
  }: {
    heading: Heading;
    /** How many rows it heads. */
    count?: number;
    /** The list's first, drawn on the list head's line rather than under it. */
    leads?: boolean;
    /** Whether the list's latest change is one a read brought; absent, nothing moves. */
    motion?: { readonly still: boolean };
  } = $props();

  const HOLDS: Record<Span, string> = {
    day: "on this day",
    month: "in this month",
    year: "in this year",
  };

  /** Held under the header while its rows scroll beneath it. */
  let stuck = $state(false);
  let node = $state<HTMLElement | undefined>(undefined);
  /** Held there under a later day's heading, which is the one to read. */
  const buried = $derived(stuck && band.shown !== node);

  const stick: Attachment<HTMLElement> = (element) => {
    node = element;
    const stop = watch(element, (now) => {
      stuck = now;
      band.hold(element, now);
    });
    return () => {
      stop();
      band.hold(element, false);
    };
  };
</script>

<!-- A band is a region of the register, so it takes the rule a region does, and
     holds at the top while its rows scroll beneath it. -->
<div
  data-heading={heading.key}
  data-stuck={stuck ? "" : undefined}
  data-leads={leads ? "" : undefined}
  class="sticky top-stuck z-10 col-span-full -mt-px flex min-h-9 items-center gap-3 border-y border-rule bg-band px-gutter tabular-nums {buried
    ? 'invisible'
    : ''}"
  transition:slide={{ fade: true, still: motion?.still ?? true }}
  {@attach stick}
>
  <span class="font-display text-weekday lowercase">{heading.word}</span>
  {#if heading.date !== undefined}
    <time datetime={heading.date}>{heading.date}</time>
  {/if}
  {#if count !== undefined}
    <span
      aria-label={`${String(count)} ${HOLDS[heading.span]}`}
      class="ml-auto grid h-[1.625rem] min-w-[1.625rem] place-items-center rounded-full border border-rule bg-paper px-1.5"
      >{count}</span
    >
  {/if}
</div>
