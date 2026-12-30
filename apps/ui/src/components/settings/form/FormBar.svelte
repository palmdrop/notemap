<script lang="ts">
  import PageBar from "$components/primitives/frame/PageBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import type { Command } from "$lib/command/command";
  import { publish } from "$lib/command/stack.svelte";

  /**
   * A form's bar: Cancel, and Save, which is always "Save" and, while it
   * cannot be pressed, says what is missing on the line over it. Docked at
   * the foot at every width, so Save is never below the fold.
   */
  let {
    missing,
    busy = false,
    label = "Save",
    oncancel,
    onsave,
  }: {
    missing?: string;
    busy?: boolean;
    label?: string;
    oncancel: () => void;
    onsave: () => void;
  } = $props();

  const save = $derived<Command>({
    id: "commit",
    label,
    primary: true,
    whileWriting: true,
    refusal: missing ?? (busy ? "saving" : undefined),
    run: onsave,
  });
  // Published by the page's head, whose way out it is.
  const cancel = $derived<Command>({
    id: "back",
    label: "Cancel",
    run: oncancel,
  });

  publish(() => [save]);
</script>

<PageBar label="Form">
  {#snippet say()}{missing ?? ""}{/snippet}
  <BarAction icon="close" command={cancel} />
  <BarAction icon="check" working={busy} why={missing} command={save} />
</PageBar>
