<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";
  import { DISCARD, MANUAL, type ByHand } from "$lib/routing/processing";
  import { ENOUGH } from "$lib/input/swiping.svelte";

  /**
   * What a swiped row uncovers, drawn under it: at its right edge the route a
   * swipe left opens, in ink once it would; at its left edge the actions a
   * swipe right stands open on. `worded` says each beside its icon, where the row is tall
   * enough to hold both.
   */
  let {
    uncovers,
    shelved,
    action,
    worded,
    refused,
    onbyhand,
  }: {
    uncovers: number;
    shelved: boolean;
    /** How wide each of what is uncovered is. */
    action: number;
    worded: boolean;
    refused: (id: ByHand) => string | undefined;
    onbyhand: (id: ByHand) => void;
  } = $props();
</script>

{#snippet shelf(id: ByHand, icon: "check" | "trash", label: string)}
  {@const why = refused(id)}
  <button
    type="button"
    disabled={why !== undefined}
    title={why ?? (worded ? undefined : label)}
    aria-label={worded ? undefined : label}
    onclick={() => onbyhand(id)}
    class="flex flex-none flex-col items-center justify-center gap-1 text-small disabled:opacity-50 {id ===
    DISCARD
      ? 'bg-danger text-paper'
      : 'bg-off text-ink'}"
    style:width="{action}px"
  >
    <Icon name={icon} />
    {#if worded}{label}{/if}
  </button>
{/snippet}

{#if uncovers < 0}
  <div
    aria-hidden="true"
    data-uncovered="route"
    class="absolute inset-y-0 right-0 flex items-center justify-end overflow-hidden transition-[background-color,color] duration-(--duration-short) ease-fade {uncovers <=
    -ENOUGH
      ? 'bg-ink text-paper'
      : 'bg-off text-ink'}"
    style:width="{-uncovers}px"
  >
    <span
      class="flex flex-none flex-col items-center justify-center gap-1 text-small"
      style:width="{action}px"
    >
      <Icon name="route" />
      {#if worded}Route{/if}
    </span>
  </div>
{:else if uncovers > 0}
  <div
    data-uncovered="by-hand"
    inert={!shelved}
    class="absolute inset-y-0 left-0 flex overflow-hidden"
    style:width="{uncovers}px"
  >
    {@render shelf(MANUAL, "check", "Manual")}
    {@render shelf(DISCARD, "trash", "Discard")}
  </div>
{/if}
