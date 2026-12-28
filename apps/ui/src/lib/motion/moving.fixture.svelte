<script lang="ts">
  import { moving } from "./moving.svelte";

  let {
    reading,
    through = "",
    items,
    answered = false,
    seen,
  }: {
    reading: boolean;
    /** What the list is read through. */
    through?: string;
    items: readonly string[];
    /** Whether what is drawn is the pool's own answer rather than a cache or nothing yet. */
    answered?: boolean;
    /** Every row that moved or stood still, and which. */
    seen: { item: string; still: boolean }[];
  } = $props();

  const list = moving({
    loading: () => reading,
    through: () => through,
    count: () => items.length,
    answered: () => answered,
  });

  function probe(node: Element, still: boolean) {
    seen.push({ item: node.textContent ?? "", still });
    return {};
  }
</script>

{#each items as item (item)}
  <div transition:probe={list.still}>{item}</div>
{/each}
