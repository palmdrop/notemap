<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";
  import { labelOf, type Command } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { swiped } from "$lib/input/swiped.svelte";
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
    offered,
  }: {
    uncovers: number;
    shelved: boolean;
    /** How wide each of what is uncovered is. */
    action: number;
    worded: boolean;
    /** The item's own command, for what is uncovered at the left. */
    offered: (id: "manual" | "discard") => Command | undefined;
  } = $props();
</script>

{#snippet shelf(command: Command, icon: "check" | "trash")}
  {@const label = labelOf(command)}
  <button
    type="button"
    disabled={command.refusal !== undefined}
    title={command.refusal ?? (worded ? undefined : label)}
    aria-label={worded ? undefined : label}
    onclick={() => {
      swiped.shut();
      take(command);
    }}
    class="flex flex-none flex-col items-center justify-center gap-1 text-small disabled:opacity-50 {command.alarm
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
  {@const manual = offered("manual")}
  {@const discard = offered("discard")}
  <div
    data-uncovered="by-hand"
    inert={!shelved}
    class="absolute inset-y-0 left-0 flex overflow-hidden"
    style:width="{uncovers}px"
  >
    {#if manual !== undefined}{@render shelf(manual, "check")}{/if}
    {#if discard !== undefined}{@render shelf(discard, "trash")}{/if}
  </div>
{/if}
