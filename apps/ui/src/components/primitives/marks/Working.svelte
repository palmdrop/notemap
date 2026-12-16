<script lang="ts">
  import type { Snippet } from "svelte";

  import { SHOWN_AFTER } from "./Asking.svelte";
  import Spinner from "./Spinner.svelte";

  /**
   * A control's mark while it works: what it shows at rest, and the spinner
   * once the work has taken as long as the asking mark waits, so a press that
   * answers at once does not flicker.
   */
  let { working, rest }: { working: boolean; rest?: Snippet } = $props();

  let shown = $state(false);

  $effect(() => {
    if (!working) {
      shown = false;
      return;
    }
    const showing = setTimeout(() => (shown = true), SHOWN_AFTER);
    return () => clearTimeout(showing);
  });
</script>

{#if working && shown}
  <Spinner />
{:else}
  {@render rest?.()}
{/if}
