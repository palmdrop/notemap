<script lang="ts">
  import Box from "$components/primitives/blocks/Box.svelte";
  import type { Command } from "$lib/command/command";

  /** The way back to the whole list, named for what is narrowing it. */
  let { command }: { command: Command | undefined } = $props();
</script>

{#if command !== undefined}
  <span class="mt-3 block">
    <Box {command} />
  </span>
{/if}
