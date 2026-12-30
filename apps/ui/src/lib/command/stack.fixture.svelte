<script lang="ts">
  import type { CommandId } from "./catalogue";
  import { publish } from "./stack.svelte";

  import { untrack } from "svelte";

  let { id, atop = false }: { id: CommandId; atop?: boolean } = $props();

  publish(() => [{ id, run: () => undefined }], {
    atop: untrack(() => atop),
  });
</script>
