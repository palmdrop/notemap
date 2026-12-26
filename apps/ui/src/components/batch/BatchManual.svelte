<script lang="ts">
  import type { BatchAction } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import ManualFields from "$components/quick/ManualFields.svelte";
  import { itemCount } from "$lib/batch/batching";

  /** One Manual mark, the same place and note, on every marked row. */
  let {
    count,
    onbatch,
    onclose,
  }: {
    count: number;
    onbatch: (action: BatchAction) => void;
    onclose: () => void;
  } = $props();

  let fields = $state<ManualFields | undefined>(undefined);
</script>

<Sheet
  title="manual · {itemCount(count)}"
  wide="dialog"
  {onclose}
  main={{ label: "Mark", onclick: () => fields?.submit() }}
>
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
