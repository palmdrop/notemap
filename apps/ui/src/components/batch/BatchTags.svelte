<script lang="ts">
  import { onMount } from "svelte";
  import type { BatchAction, Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import TagSet from "$components/primitives/controls/tags/TagSet.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import { client } from "$lib/client/client";
  import { steady } from "$lib/list/steady";
  import { triggeredBy } from "$lib/templates/templates";
  import { TRIGGER_NAMESPACE } from "$lib/templates/trigger";

  /**
   * The tags the selected rows carry, taken and added the way a row's are: a
   * tag typed or picked goes on every selected row at once, its × takes it
   * off every one. A tag on only some of them says how many, and pressing it
   * puts it on the rest. Trigger tags are routed, not tagged: the batch's
   * Route is where they are.
   */
  let {
    marked,
    onbatch,
    onclose,
  }: {
    marked: readonly Item[];
    onbatch: (action: BatchAction) => void;
    onclose: () => void;
  } = $props();

  let set = $state<TagSet | undefined>(undefined);

  const ordinary = (name: string): boolean =>
    triggeredBy(name) === undefined && !name.startsWith(TRIGGER_NAMESPACE);

  /** How many of the selected rows carry each tag they carry, the most carried first. */
  const counted = $derived.by(() => {
    const counts: Record<string, number> = {};
    for (const item of marked) {
      for (const tag of item.tags ?? []) {
        if (ordinary(tag.name)) counts[tag.name] = (counts[tag.name] ?? 0) + 1;
      }
    }
    return Object.entries(counts).sort(
      ([a, many], [b, more]) => more - many || a.localeCompare(b),
    );
  });

  /** In the order the sheet opened with: a tag put on the rest does not move from under the press. */
  const keep = steady<string>((name) => name);
  const names = $derived(keep.hold(counted.map(([name]) => name)));

  const inUse = client.tags.inUse;

  /**
   * Every tag offered since the sheet opened, in the order first offered: a
   * tag taken off stays offered to be put back, and the offer does not
   * reorder under the pointer as the tags in use are read again.
   */
  let known: string[] = [];
  const offered = $derived.by(() => {
    const now = [...$inUse.map((use) => use.name), ...names].filter(ordinary);
    known = [...new Set([...known, ...now])];
    return known;
  });

  function partly(name: string): string | undefined {
    const on = counted.find(([one]) => one === name)?.[1] ?? 0;
    return on === marked.length
      ? undefined
      : `${String(on)}/${String(marked.length)}`;
  }

  onMount(() => set?.add());
</script>

<Sheet
  title="tag {marked.length} selected"
  {onclose}
  main={{ label: "Done", onclick: onclose }}
>
  <TagSet
    bind:this={set}
    {names}
    {offered}
    {partly}
    field
    label="Add a tag to every selected item"
    onadd={(tag) => onbatch({ kind: "tag", tag })}
    onremove={(tag) => onbatch({ kind: "untag", tag })}
  />
  <p class="m-0 px-gutter pb-3 text-small text-muted">
    A dashed tag is on some of them, and says how many: press it to put it on
    all. × takes a tag off all of them.
  </p>
  {#snippet foot()}
    <ActionBar label="Tag">
      <BarAction icon="check" label="Done" primary onclick={onclose} />
    </ActionBar>
  {/snippet}
</Sheet>
