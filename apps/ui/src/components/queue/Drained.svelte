<script lang="ts">
  import { isWhole, WHOLE, type Filter } from "@notemap/client";

  import ClearFilters from "$components/tags/ClearFilters.svelte";
  import type { Command } from "$lib/command/command";
  import { nameOf } from "$lib/destinations/destinations";
  import { nothingMatches, QUEUE_EMPTY } from "$lib/status/said";

  /**
   * Reaching the end is what the queue is for, so it is said once, quietly,
   * where the rows were. Filtered, it says what is not waiting, and never
   * that the queue is empty.
   */
  let {
    filter = WHOLE,
    clear,
  }: {
    filter?: Filter;
    /** Reads the whole queue again, where it is narrowed. */
    clear?: Command | undefined;
  } = $props();
</script>

<!-- Centred under the box, with room above, as a list with nothing in it reads. -->
<div
  class="flex flex-col items-center px-gutter pt-12 pb-6 text-center text-muted"
>
  {#if isWhole(filter)}
    {QUEUE_EMPTY}
  {:else}
    {nothingMatches(filter, nameOf)}
    <ClearFilters command={clear} />
  {/if}
</div>
