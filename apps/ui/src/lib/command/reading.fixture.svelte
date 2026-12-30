<script lang="ts">
  import { published } from "./stack.svelte";

  const ids = $derived(
    published().flatMap((get) => get().map((command) => command.id)),
  );
</script>

<output data-published>{ids.join(" ")}</output>
