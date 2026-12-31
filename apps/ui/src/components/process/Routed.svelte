<script lang="ts">
  import Band from "$components/primitives/blocks/Band.svelte";
  import Spinner from "$components/primitives/marks/Spinner.svelte";
  import Facts from "$components/primitives/rows/Facts.svelte";
  import type { IconName } from "$components/primitives/icon/Icon.svelte";
  import LinkRow from "$components/primitives/rows/LinkRow.svelte";
  import type { CommandId } from "$lib/command/catalogue";
  import { labelOf, type Command } from "$lib/command/command";
  import { rise } from "$lib/motion/motion";

  import type { Routed, Sending } from "./sending.svelte";

  /**
   * The route just made, drawn in the check's place: what it holds, where it
   * stands, and what to do next. Replaced by the next decision.
   */
  let {
    routed,
    sending,
    after,
  }: {
    routed: Routed;
    sending: Sending;
    /** What to do next, as the page publishes it. */
    after: readonly Command[];
  } = $props();

  const ICONS: Partial<Record<CommandId, IconName>> = {
    process: "route",
    "save-template": "template",
    open: "file",
  };
</script>

<div in:rise>
  <Facts facts={routed.facts} />
  {#if sending.state !== undefined}
    {@const state = sending.state}
    <div
      role="status"
      class="grid grid-cols-[6.5rem_minmax(0,1fr)] items-baseline gap-x-3 border-b border-rule px-gutter py-3 {state.tone ===
      'good'
        ? 'bg-signal'
        : 'bg-tag'}"
    >
      <span class="text-small">state</span>
      <span
        class="flex min-w-0 items-center gap-2 {state.tone === 'danger'
          ? 'text-danger'
          : ''}"
      >
        {#if state.tone === "under"}<Spinner />{/if}
        {state.said}
      </span>
    </div>
  {/if}
  <Band>and then</Band>
  {#each after as command (command.id)}
    <LinkRow icon={ICONS[command.id]} title={labelOf(command)} {command} />
  {/each}
</div>
