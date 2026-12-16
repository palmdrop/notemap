<script lang="ts">
  import type { Snippet } from "svelte";

  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";

  import { SHOWN_AFTER } from "./Asking.svelte";
  import Spinner from "./Spinner.svelte";

  /**
   * A control's mark and word while it works: the spinner once the work has
   * taken as long as the asking mark waits, so a press that answers at once
   * draws nothing. It takes the icon's place, at the icon's `size`, or without an icon
   * lies over the word, which keeps its room; either way appearing moves
   * nothing.
   */
  let {
    working,
    size,
    icon,
    children,
  }: {
    working: boolean;
    size: string;
    icon?: IconName;
    children: Snippet;
  } = $props();

  let shown = $state(false);

  $effect(() => {
    if (!working) {
      shown = false;
      return;
    }
    const showing = setTimeout(() => (shown = true), SHOWN_AFTER);
    return () => clearTimeout(showing);
  });

  const due = $derived(working && shown);
</script>

{#if icon !== undefined}
  {#if due}
    <span class="grid shrink-0 place-items-center {size}"><Spinner /></span>
  {:else}
    <Icon name={icon} class={size} />
  {/if}
  {@render children()}
{:else}
  <span class="inline-grid place-items-center">
    <span class="[grid-area:1/1] {due ? 'opacity-0' : ''}"
      >{@render children()}</span
    >
    {#if due}<span class="[grid-area:1/1]"><Spinner /></span>{/if}
  </span>
{/if}
