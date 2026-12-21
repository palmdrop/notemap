<script lang="ts" module>
  import { SvelteMap } from "svelte/reactivity";
  import type { Item as Held } from "@notemap/client";

  /**
   * What the queue last held of each item on it or kept, kept across the
   * surface being drawn again, so a row in its window survives leaving and
   * coming back.
   */
  const seen = new SvelteMap<string, Held>();
</script>

<script lang="ts">
  import { handedness } from "$lib/frame/handedness.svelte";
  import { swiped } from "$lib/input/swiped.svelte";
  import { resolve } from "$app/paths";

  import Icon from "$components/primitives/icon/Icon.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { sayLanded } from "$lib/capture/landed";
  import { heldHint } from "$lib/list/held-hint.svelte";
  import { onDestroy, onMount, untrack } from "svelte";

  import { replaceState } from "$app/navigation";
  import { page } from "$app/state";

  import type { Item } from "@notemap/client";

  import Capture from "$components/capture/Capture.svelte";
  import Drained from "$components/queue/Drained.svelte";
  import List from "$components/list/List.svelte";
  import { listing } from "$components/list/listing.svelte";
  import { isCapture } from "$lib/capture/refused";
  import RefusedRow from "./RefusedRow.svelte";
  import { client } from "$lib/client/client";
  import { placeOf } from "$lib/list/held";
  import { firings, phaseOf } from "$lib/routing/firings.svelte";
  import { leave } from "$lib/frame/leaving.svelte";
  import { observed } from "$lib/client/observed.svelte";

  /** On the queue's address, once, on the way back from processing. */
  const SELECTED = "selected";

  const queueCount = client.counts.queue;

  /** The capture box is selected rather than a row: it is the head of the queue. */
  let atCapture = $state(false);
  let capture = $state<Capture | undefined>(undefined);

  /** Back from processing with a row still selected: the keys are its, not the field's. */
  const arrived = page.url.searchParams.get(SELECTED);

  const listed = observed(client.queue);
  const list = $derived(listed.current);

  /** Captures the pool refused, kept on this device: rows at the queue's end. */
  const outbox = client.outbox;
  const kept = $derived(
    $outbox.filter((held) => held.state === "refused").filter(isCapture),
  );

  /**
   * A route in its window keeps its row, by hand or by trigger tag, until the
   * window closes and the row slides out. The pool has already taken the item
   * off the queue, so the row is drawn from what this list last held of it,
   * or, after a reload, from the item read again, and kept as the client's
   * copy changes.
   */
  $effect(() => {
    for (const row of list.items) seen.set(row.id, row);
  });
  /** Items read for a window, once each; one whose read failed is asked again. */
  const asked: Record<string, true> = {};
  $effect(() => {
    for (const firing of firings.open) {
      if (untrack(() => seen.has(firing.item)) || asked[firing.item]) continue;
      asked[firing.item] = true;
      void client.item(firing.item).then(
        ({ item }) => {
          if (item === undefined) {
            delete asked[firing.item];
            return;
          }
          // Only one whose every record is this window's was queue work: a
          // route again from the feed is not.
          const first =
            item.archived === undefined &&
            (item.routing === undefined ||
              item.routing.records === item.routing.pending);
          if (first && untrack(() => keptIds.includes(item.id))) {
            seen.set(item.id, item);
          }
        },
        () => {
          delete asked[firing.item];
        },
      );
    }
  });
  /**
   * Whose rows are kept: a route in its window, and an item whose route is
   * being made or looked up, which the pool takes off the queue before the
   * shell can name the route. A string, since the clock ticks each second and
   * an equal one leaves the subscriptions below as they are.
   */
  const windowed = $derived(
    [
      ...new Set([
        ...firings.open
          .filter((firing) => phaseOf(firing, firings.now) === "window")
          .map((firing) => firing.item),
        ...firings.awaited,
      ]),
    ].join(" "),
  );
  const keptIds = $derived(windowed === "" ? [] : windowed.split(" "));
  // An item no longer drawn here is forgotten: routed again later, from the
  // feed or its own page, it was not this queue's work.
  $effect(() => {
    const keep = new Set([
      ...list.items.map((row) => row.id),
      ...keptIds,
      ...(queue.selected === undefined ? [] : [queue.selected]),
    ]);
    untrack(() => {
      for (const id of seen.keys()) if (!keep.has(id)) seen.delete(id);
    });
  });
  // Off the queue, a kept row is still the client's item: a tag put on it
  // in its window is drawn.
  $effect(() => {
    const watching = keptIds.map((id) =>
      client.held(id).subscribe((item) => {
        if (item !== undefined && untrack(() => seen.has(id))) {
          seen.set(id, item);
        }
      }),
    );
    return () => {
      for (const one of watching) one.unsubscribe();
    };
  });
  const inWindow = $derived(
    keptIds
      .filter((id) => !list.items.some((row) => row.id === id) && seen.has(id))
      .map((id) => seen.get(id) as Item),
  );

  function withWindows(live: readonly Item[]): readonly Item[] {
    let drawn = [...live];
    for (const kept of inWindow) {
      if (drawn.some((row) => row.id === kept.id)) continue;
      const place = placeOf(drawn, kept, list.order);
      drawn = [...drawn.slice(0, place), kept, ...drawn.slice(place)];
    }
    return drawn;
  }

  const queue = listing({
    surface: "queue",
    list: client.queue,
    load: () => client.loadQueue(),
    live: (items) => withWindows(items),
    arrived: arrived ?? undefined,
    ontop: (from) => {
      if (from === undefined && !atCapture) return false;
      toCapture();
      return true;
    },
    onenter: () => {
      if (!atCapture) return false;
      capture?.take();
      return true;
    },
    ondeselect: () => (atCapture = false),
    commands: () =>
      atCapture
        ? [
            { id: "tag", label: "tag", run: () => capture?.tag() },
            { id: "edit", label: "write", run: () => capture?.take() },
            { id: "capture", label: "capture", run: () => capture?.commit() },
          ]
        : [],
  });

  /** A held row is still drawn, so the queue is not empty until it is let go. */
  const drained = $derived(
    !list.loading &&
      !list.fromCache &&
      list.failure === undefined &&
      queue.rows.length === 0,
  );

  // Left without a scroll, a row stood open would be found open on return.
  onDestroy(swiped.shut);

  onMount(() => {
    // Read once: the address is put back so a reload does not reselect it.
    if (arrived !== null) {
      const plain = new URL(page.url);
      plain.searchParams.delete(SELECTED);
      replaceState(plain, {});
    }
  });

  // A row taken by any way at all — a click, a key, the way back from
  // processing — is the one selection there is.
  $effect(() => {
    if (queue.selected !== undefined) atCapture = false;
  });

  /** Writing in the box is being at the head of the queue, and no row is selected meanwhile. */
  function captureFocused() {
    // Asked first, the question took the focus, and the box is given it back.
    let asked = false;
    leave(() => {
      queue.deselect();
      atCapture = true;
      if (asked) capture?.take();
    });
    asked = true;
  }

  function toCapture() {
    queue.deselect();
    atCapture = true;
    capture?.take();
  }
</script>

<svelte:head>
  <title>
    Queue ({$queueCount}) | Notemap
  </title>
</svelte:head>

{#if width.wide}
  <Capture
    bind:this={capture}
    focus={false}
    selected={atCapture}
    onfocus={captureFocused}
    oncaptured={(item) => sayLanded(item, list.order)}
  />
{:else if !width.wide && !queue.marking.on}
  <!-- At the foot, and lifted clear of the status line while it is drawn.
       Selecting, the foot is the batch's. -->
  <a
    href={resolve("/capture")}
    aria-label="Capture"
    title="Capture"
    class="fixed {handedness.choice === 'left'
      ? 'left-4'
      : 'right-4'} bottom-[calc(1rem+env(safe-area-inset-bottom))] z-20 grid size-fab place-items-center rounded-full border border-rule bg-chip no-underline hover:no-underline active:bg-off-down motion-safe:transition-[bottom] [body:has([data-status-line])_&]:bottom-[calc(var(--spacing-foot)+0.5rem+env(safe-area-inset-bottom))]"
  >
    <Icon name="plus" class="size-10" />
  </a>
{/if}

{#snippet hint()}
  <!-- Said over the skeleton too, so the first page does not land under it. -->
  {#if !width.wide && heldHint.due && (queue.rows.length > 1 || (list.loading && queue.rows.length === 0)) && !queue.marking.on}
    <p class="-mx-3.5 px-gutter py-2 text-small text-muted">
      Hold a row to select several.
    </p>
  {/if}
{/snippet}

{#snippet refusedRows()}
  {#each kept as held (held.id)}
    <RefusedRow {held} />
  {/each}
{/snippet}

<!-- The list stays drawn while the queue is drained, so the first row into it
     and the last row out of it move as any other. -->
<List
  listing={queue}
  shelves
  firings={(id) => firings.open.filter((firing) => firing.item === id)}
  head={hint}
  kept={kept.length > 0 ? refusedRows : undefined}
/>

{#if drained}
  <Drained filter={list.filter} onwhole={queue.reading.clear} />
{/if}
