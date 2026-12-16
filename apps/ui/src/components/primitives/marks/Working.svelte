<script lang="ts">
  import type { Snippet } from "svelte";

  import { SHOWN_AFTER } from "./Asking.svelte";
  import Spinner from "./Spinner.svelte";

  /**
   * A control's mark while it works: what it shows at rest, and the spinner
   * once the work has taken as long as the asking mark waits, so a press that
   * answers at once does not flicker. The spinner stands in a slot of `size`,
   * the icon's, held from the press and hidden until due, so appearing moves
   * nothing.
   */
  let {
    working,
    size,
    rest,
  }: { working: boolean; size: string; rest?: Snippet } = $props();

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

{#if working && (shown || rest === undefined)}
  <span
    class="grid shrink-0 place-items-center {size} {shown ? '' : 'invisible'}"
  >
    <Spinner />
  </span>
{:else}
  {@render rest?.()}
{/if}
