<script lang="ts">
  import type { Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import type { Command, Subject } from "$lib/command/command";
  import { publish } from "$lib/command/stack.svelte";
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

  const on = $derived<Subject>({ kind: "capture", item });
  const attach = $derived<Command>({
    id: "attach",
    on,
    refusal: editing.busy ? "saving" : undefined,
    run: () => picker?.click(),
  });
  const cancel = $derived<Command>({
    id: "back",
    label: "Cancel",
    run: () => editing.close(),
  });
  const save = $derived<Command>({
    id: "commit",
    label: "Save",
    on,
    primary: true,
    whileWriting: true,
    refusal: editing.busy ? "saving" : undefined,
    run: () => void editing.save(),
  });

  // Drawn inside whatever surface opened it, so its `esc` is reached first.
  publish(() => [attach, cancel, save]);

  function pick(event: Event): void {
    const files = [...((event.currentTarget as HTMLInputElement).files ?? [])];
    if (picker !== undefined) picker.value = "";
    if (files.length > 0) editing.pick(files);
  }
</script>

<ActionBar label="Editing">
  {#snippet say()}{#if sealed(item, untried)}Sealed: saving makes a revision,
      and what was routed stays as it was.{/if}{/snippet}
  <BarAction icon="attach" command={attach} />
  <BarAction icon="close" command={cancel} />
  <BarAction icon="check" working={editing.busy} command={save} />
</ActionBar>
<input
  bind:this={picker}
  type="file"
  multiple
  onchange={pick}
  aria-label="Files to carry"
  class="hidden"
/>
