<script lang="ts">
  import type { BatchAction, Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import ManualFields from "$components/quick/ManualFields.svelte";
  import { itemCount, leftManual } from "$lib/batch/batching";
  import { marked as holdsMark } from "$lib/routing/processing";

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
  const nothing = $derived(marked.every(holdsMark));
</script>

<Sheet
  title="manual · {itemCount(marked.length)}"
  wide="dialog"
  tall
  {onclose}
  {...nothing
    ? {}
    : { main: { label: "Mark", onclick: () => fields?.submit() } }}
>
  {#if left !== undefined}
    <p class="m-0 px-gutter pb-3 text-small text-muted">{left}</p>
  {/if}
  <ManualFields
    bind:this={fields}
    id="batch-manual"
    direct={false}
    disabled={nothing}
    onmark={(mark) => {
      onclose();
      onbatch({ kind: "mark", ...mark });
      return Promise.resolve(undefined);
    }}
  />
  {#snippet foot()}
    <ActionBar label="Manual">
      <BarAction
        icon="check"
        label="Mark"
        primary
        disabled={nothing}
        onclick={() => fields?.submit()}
      />
    </ActionBar>
  {/snippet}
</Sheet>
