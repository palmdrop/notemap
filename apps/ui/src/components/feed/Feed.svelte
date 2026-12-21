<script lang="ts">
  import { isWhole } from "@notemap/client";

  import Body from "$components/primitives/register/Body.svelte";
  import Rail from "$components/primitives/register/Rail.svelte";
  import Prose from "$components/primitives/text/Prose.svelte";
  import ClearFilters from "$components/tags/ClearFilters.svelte";
  import List from "$components/list/List.svelte";
  import { listing } from "$components/list/listing.svelte";
  import { client } from "$lib/client/client";
  import { nameOf } from "$lib/destinations/destinations";
  import { NOTHING_CAPTURED, nothingMatches } from "$lib/status/said";

  // Nothing leaves the whole feed, but a row whose filter tag is taken off
  // leaves a filtered one, and is held where it stood until the selection
  // leaves it, as a decision's row is on the queue.
  const feed = listing({
    surface: "feed",
    list: client.feed,
    load: () => client.loadFeed(),
    revises: true,
  });

  const list = $derived(feed.list);

  const bare = $derived(
    !list.loading &&
      !list.fromCache &&
      list.failure === undefined &&
      list.items.length === 0,
  );
</script>

{#snippet nothing()}
  {#if isWhole(list.filter)}
    <Rail>feed</Rail>
    <Body>
      <Prose text={NOTHING_CAPTURED} />
    </Body>
  {:else}
    <!-- Centred, with room above, as the queue's is. -->
    <div
      class="col-span-full flex flex-col items-center px-gutter pt-12 pb-6 text-center text-muted"
    >
      {nothingMatches(list.filter, nameOf)}
      <ClearFilters filter={list.filter} onclick={feed.reading.clear} />
    </div>
  {/if}
{/snippet}

<List listing={feed} empty={bare ? nothing : undefined} />
