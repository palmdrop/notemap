<script lang="ts">
  import { untrack } from "svelte";

  import type { Command } from "$lib/command/command";
  import { publish } from "$lib/command/stack.svelte";

  let { commands }: { commands: () => readonly Command[] } = $props();

  publish(untrack(() => commands));
</script>

<input aria-label="a field" />
