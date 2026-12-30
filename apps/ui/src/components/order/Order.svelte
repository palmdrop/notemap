<script lang="ts">
  import { page } from "$app/state";
  import type { RouteId } from "$app/types";

  import OrderSelector from "$components/primitives/controls/OrderSelector.svelte";
  import { client } from "$lib/client/client";
  import { log } from "$lib/log/log.svelte";
  import type { Surface } from "$lib/list/order";
  import { turnTo } from "$lib/list/turn";

  const queue = client.queue;
  const feed = client.feed;

  /** Settings and an item have no end to start from, so they are offered none. */
  const READING: Partial<Record<RouteId, Surface>> = {
    "/": "queue",
    "/feed": "feed",
    "/log": "log",
  };

  const reading = $derived(
    page.route.id === null ? undefined : READING[page.route.id],
  );

  const order = $derived(
    reading === undefined
      ? undefined
      : reading === "log"
        ? log.order
        : reading === "feed"
          ? $feed.order
          : $queue.order,
  );

  const reloading = $derived(
    reading === "log"
      ? log.loading
      : reading === "feed"
        ? $feed.loading
        : $queue.loading,
  );
</script>

{#if reading !== undefined && order !== undefined}
  <OrderSelector
    {order}
    by={reading === "feed" ? $feed.by : "capture"}
    keyed={reading === "feed"}
    reading={reloading}
    onchoose={(wanted, by) => turnTo(reading, wanted, by)}
  />
{/if}
