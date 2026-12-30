<script lang="ts">
  import type { Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import { firings, phaseOf } from "$lib/routing/firings.svelte";
  import { sealed } from "$lib/item/lineage";

  import type { Editing } from "./editing.svelte";

  /** What an edit offers where the item's actions stood: Attach, Cancel and Save. */
  let { item, editing }: { item: Item; editing: Editing } = $props();

  /** Routes on it in their windows, as the status line draws them: one whose window the shell was not told counts. */
  const untried = $derived(
    firings.open.filter(
      (one) => one.item === item.id && phaseOf(one, firings.now) === "window",
    ).length,
  );

  let picker = $state<HTMLInputElement | undefined>(undefined);

  function pick(event: Event): void {
    const files = [...((event.currentTarget as HTMLInputElement).files ?? [])];
    if (picker !== undefined) picker.value = "";
    if (files.length > 0) editing.pick(files);
  }
</script>

<ActionBar label="Editing">
  {#snippet say()}{#if sealed(item, untried)}Sealed: saving makes a revision,
      and what was routed stays as it was.{/if}{/snippet}
  <BarAction
    icon="attach"
    label="Attach"
    disabled={editing.busy}
    onclick={() => picker?.click()}
  />
  <BarAction
    icon="close"
    label="Cancel"
    command="back"
    onclick={() => editing.close()}
  />
  <BarAction
    icon="check"
    label="Save"
    primary
    working={editing.busy}
    command="commit"
    onclick={() => void editing.save()}
  />
</ActionBar>
<input
  bind:this={picker}
  type="file"
  multiple
  onchange={pick}
  aria-label="Files to carry"
  class="hidden"
/>
