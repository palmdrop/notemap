<script lang="ts">
  import { tick, type Snippet } from "svelte";

  import { grow } from "$lib/motion/motion";

  import { clamped } from "./clamped";

  let { children }: { children: Snippet } = $props();

  let box = $state<HTMLDivElement>();
  let open = $state(false);
  let over = $state(0);

  $effect(() => {
    const element = box;
    if (element === undefined || open) {
      over = 0;
      return;
    }
    return clamped(element, (lines) => (over = lines));
  });

  async function unclamp() {
    const element = box;
    const from = element?.offsetHeight ?? 0;
    open = true;
    await tick();
    if (element !== undefined) grow(element, from);
  }
</script>

<!-- Ten lines, then a cue saying how many more there are. The height holds
     the space between paragraphs to the same ten lines' worth. -->
<div bind:this={box} class={open ? undefined : "line-clamp-10 max-h-[10lh]"}>
  {@render children()}
</div>

{#if over > 0}
  <button
    type="button"
    onclick={() => void unclamp()}
    class="mt-1.5 hover:underline"
  >
    + {over} lines
  </button>
{/if}
