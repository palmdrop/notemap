<script lang="ts">
  import { client } from "$lib/client/client";
  import { today } from "$lib/time/today.svelte";

  /**
   * Two squares under the menu: today's date, and how much was captured
   * today. Read at a glance; nothing to press.
   */
  const captured = client.counts.capturedToday;

  const now = $derived(new Date(today.now));

  let counted = new Date().toDateString();
  $effect(() => {
    const day = now.toDateString();
    // A new day is a new count: the one held is yesterday's.
    if (day === counted) return;
    counted = day;
    void client.counts.load().catch(() => undefined);
  });

  const month = $derived(now.toLocaleDateString(undefined, { month: "long" }));
</script>

<div aria-label="Today" role="group" class="grid grid-cols-2 gap-3 p-gutter">
  <div
    class="flex min-h-26 flex-col justify-between rounded-control bg-tag p-3"
  >
    <span class="text-small text-tag-ink">{month}</span>
    <span class="font-display text-figure tabular-nums">{now.getDate()}</span>
  </div>
  <div
    class="flex min-h-26 flex-col justify-between rounded-control bg-tag p-3"
  >
    <span class="text-small text-tag-ink">Captured today</span>
    <span class="font-display text-figure tabular-nums">{$captured ?? "–"}</span
    >
  </div>
</div>
