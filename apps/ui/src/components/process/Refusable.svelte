<script lang="ts">
  import type { Snippet } from "svelte";

  import Box from "$components/primitives/blocks/Box.svelte";

  import type { Choosing } from "./choosing.svelte";

  /** A row of where, and beside one that was refused, Check again where asking can help. */
  let {
    choosing,
    id,
    name,
    children,
  }: {
    choosing: Choosing;
    id: string;
    name: string;
    children: Snippet;
  } = $props();
</script>

{#if choosing.mayTryAgain(id)}
  <div
    role="group"
    aria-label={name}
    class="grid grid-cols-[minmax(0,1fr)_auto] items-center border-b border-rule pr-gutter [&>:first-child]:border-b-0"
  >
    {@render children()}
    <Box
      icon="refresh"
      title="Check {name} again"
      onclick={() => void choosing.taken(id)}>Check again</Box
    >
  </div>
{:else}
  {@render children()}
{/if}
