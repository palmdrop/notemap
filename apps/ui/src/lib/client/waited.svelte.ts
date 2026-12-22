import { onMount } from "svelte";

import type { PendingOperation } from "@notemap/client";

import { client } from "./client";

/** Online, a send lands well within this, and is not counted as waiting. */
export const COUNTED_AFTER = 1_000;

/**
 * The outbox operations still to send that have waited long enough to count,
 * never a refusal. Most drain before then, and a count that came and went
 * would say nothing but move what it is drawn in. Work restored from an
 * earlier session has waited already.
 */
export function waited() {
  let unsent = $state<readonly PendingOperation[]>([]);
  let clock = $state(Date.now());

  onMount(() => {
    const watching = client.outbox.subscribe((held) => {
      unsent = held.filter((one) => one.state !== "refused");
    });
    return () => watching.unsubscribe();
  });

  $effect(() => {
    const due = unsent
      .map((held) => Date.parse(held.at) + COUNTED_AFTER)
      .filter((at) => at > clock);
    if (due.length === 0) return;
    const timer = setTimeout(
      () => (clock = Date.now()),
      Math.min(...due) - Date.now(),
    );
    return () => clearTimeout(timer);
  });

  const counted = $derived(
    unsent.filter((held) => clock - Date.parse(held.at) >= COUNTED_AFTER),
  );

  return {
    get operations(): readonly PendingOperation[] {
      return counted;
    },
  };
}
