<script lang="ts">
  import type { BatchAction, Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import ManualFields from "$components/quick/ManualFields.svelte";
  import { itemCount, leftManual } from "$lib/batch/batching";

  /** One Manual mark, the same place and note, on every marked row. */
  let {
    marked,
    onbatch,
    onclose,
  }: {
    marked: readonly Item[];
    onbatch: (action: BatchAction) => void;
    onclose: () => void;
  } = $props();

  let fields = $state<ManualFields | undefined>(undefined);

  const left = $derived(leftManual(marked));
</script>

<Sheet
  title="manual · {itemCount(marked.length)}"
  wide="dialog"
  {onclose}
  main={{ label: "Mark", onclick: () => fields?.submit() }}
>
  {#if left !== undefined}
    <p class="m-0 px-gutter pb-3 text-small text-muted">{left}</p>
  {/if}
  <ManualFields
    bind:this={fields}
    id="batch-manual"
    onmark={(mark) => {
      onclose();
      onbatch({ kind: "mark", ...mark });
    }}
  />
  {#snippet foot()}
    <ActionBar label="Manual">
      <BarAction
        icon="check"
        label="Mark"
        primary
        onclick={() => fields?.submit()}
      />
    </ActionBar>
  {/snippet}
</Sheet>
