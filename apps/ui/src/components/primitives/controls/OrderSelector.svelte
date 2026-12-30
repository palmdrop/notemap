<script lang="ts">
  import type { Key, Order } from "@notemap/client";

  import Segmented from "$components/primitives/blocks/Segmented.svelte";
  import { ENDS, KEYS } from "$lib/list/order";

  const SLOW = 400;

  /**
   * Held while a read is walking: the surface cannot turn around until that one
   * lands, and a control showing an order the surface is not in would lie.
   *
   * `keyed` offers the key as well as the end, which only the feed has.
   */
  let {
    order,
    by = "capture",
    keyed = false,
    reading = false,
    onchoose,
  }: {
    order: Order;
    by?: Key;
    keyed?: boolean;
    reading?: boolean;
    onchoose: (order: Order, by: Key) => void;
  } = $props();

  /** Greyed only once a read has walked long enough to be seen walking. */
  let slow = $state(false);
  $effect(() => {
    if (!reading) {
      slow = false;
      return;
    }
    const timer = setTimeout(() => (slow = true), SLOW);
    return () => clearTimeout(timer);
  });
</script>

<div class="flex flex-col gap-2">
  <Segmented
    label="Order"
    value={order}
    options={ENDS}
    held={reading}
    disabled={slow}
    onchoose={(end) => onchoose(end, keyed ? by : "capture")}
  />
  {#if keyed}
    <Segmented
      label="Ordered by"
      value={by}
      options={KEYS}
      held={reading}
      disabled={slow}
      onchoose={(key) => onchoose(order, key)}
    />
  {/if}
</div>
