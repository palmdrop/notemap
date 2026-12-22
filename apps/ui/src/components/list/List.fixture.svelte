<script lang="ts">
  import { untrack } from "svelte";

  import Header from "$components/frame/Header.svelte";
  import { client } from "$lib/client/client";

  import List from "./List.svelte";
  import { listing } from "./listing.svelte";

  let {
    surface = "queue",
    headed = false,
  }: { surface?: "queue" | "feed"; headed?: boolean } = $props();

  const list = untrack(() =>
    surface === "queue"
      ? listing({
          surface,
          list: client.queue,
          load: () => client.loadQueue(),
        })
      : listing({ surface, list: client.feed, load: () => client.loadFeed() }),
  );
</script>

{#if headed}
  <Header title={surface} list onmenu={() => {}} />
{/if}
<List listing={list} />
