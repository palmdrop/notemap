<script lang="ts">
  import type { ManualMark, RoutingRecord } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import { client } from "$lib/client/client";
  import { reachable } from "$lib/client/reachable.svelte";
  import { aboutItem, excerptOf } from "$lib/item/excerpt";
  import { amend, manual } from "$lib/routing/quick";

  import ManualFields from "./ManualFields.svelte";

  /**
   * The quick route sheet in its Manual mode: where the item went and a note,
   * marked at once. Given a record, it says again what that mark says.
   */
  let {
    item: id,
    record,
    onmarked,
    onclose,
  }: {
    item: string;
    record?: RoutingRecord;
    onmarked?: () => void;
    onclose: () => void;
  } = $props();

  const held = $derived(client.held(id));
  const item = $derived($held);
  const pool = reachable();

  let fields = $state<ManualFields | undefined>(undefined);
  let busy = $state(false);
  let said = $state("");

  const verb = $derived(record === undefined ? "Mark" : "Save");

  const initial = $derived.by((): ManualMark => {
    const target = record?.target;
    if (target?.kind !== "user") return {};
    return {
      ...(target.place === undefined ? {} : { place: target.place }),
      ...(target.note === undefined ? {} : { note: target.note }),
    };
  });

  async function mark(mark: ManualMark): Promise<void> {
    busy = true;
    said = "";
    const about = item === undefined ? undefined : aboutItem(item);
    const failed =
      record === undefined
        ? await manual(id, mark, about)
        : await amend(record, mark, about);
    busy = false;
    if (failed !== undefined) {
      said = failed;
      return;
    }
    // Closing lets go of the mode the callback came with.
    const then = onmarked;
    onclose();
    then?.();
  }
</script>

<Sheet
  title={record === undefined ? "manual" : "change manual"}
  wide="dialog"
  tall
  {onclose}
  main={{ label: verb, onclick: () => fields?.submit() }}
>
  {#if item !== undefined}
    <p class="truncate px-gutter pt-3 pb-1 text-muted">
      {excerptOf(client.says(item)) ?? item.payload.type}
    </p>
  {/if}
  {#if said !== ""}
    <p role="status" class="px-gutter py-2 text-danger">{said}</p>
  {:else if !pool.yes}
    <p role="status" class="px-gutter py-2 text-muted">
      The pool is out of reach, so nothing can be marked from here until it
      answers.
    </p>
  {/if}
  <ManualFields
    bind:this={fields}
    id="manual-{id}"
    {initial}
    busy={busy || !pool.yes}
    onmark={(given) => void mark(given)}
  />
  {#snippet foot()}
    <ActionBar label="Manual">
      <BarAction
        icon="check"
        label={verb}
        primary
        disabled={busy || !pool.yes}
        onclick={() => fields?.submit()}
      />
    </ActionBar>
  {/snippet}
</Sheet>
