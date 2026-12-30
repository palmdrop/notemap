<script lang="ts">
  import { goto } from "$app/navigation";

  import Order from "$components/order/Order.svelte";
  import Toggle from "$components/primitives/blocks/Toggle.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import type { Choice, Command } from "$lib/command/command";
  import { orderCommand } from "$lib/command/order";
  import { take } from "$lib/command/take";
  import { publish } from "$lib/command/stack.svelte";
  import { log } from "$lib/log/log.svelte";

  import { logHref } from "./href";
  import { toggled, viewsIn, VIEWS, type View } from "./views";

  /**
   * The log's filter, as the queue's and the feed's: the header's filter
   * opens it, a sheet on a phone and a panel at the right when wide, holding
   * the order and the views the log is narrowed to, each a box that can be
   * on. None on is everything.
   */
  let open = $state(false);

  const taken = $derived(viewsIn(log.kinds));

  function read(kinds: readonly View["kinds"][number][] | undefined): void {
    void goto(logHref(log.order, { item: log.item, kinds, batch: log.batch }), {
      keepFocus: true,
      noScroll: true,
    });
  }

  const views = $derived(
    VIEWS.map((view): Choice & { readonly on: boolean } => ({
      key: view.name,
      label: view.name.charAt(0).toUpperCase() + view.name.slice(1),
      on: taken.includes(view),
      run: () => read(toggled(log.kinds, view)),
    })),
  );

  const clearing = $derived<Command>({
    id: "clear-filters",
    run: () => read(undefined),
  });

  publish(() => [
    ...(log.kinds === undefined ? [] : [clearing]),
    {
      id: "filter",
      count: taken.length,
      run: () => {
        open = true;
      },
    },
    { id: "log-view", choices: views },
    orderCommand("log", {
      order: log.order,
      by: "capture",
      reading: log.loading,
    }),
  ]);
</script>

{#if open}
  <Sheet title="filter" onclose={() => (open = false)}>
    <section class="border-b border-rule px-gutter pt-3 pb-4">
      <h3 class="mb-2">Order</h3>
      <Order />
    </section>
    <section class="border-b border-rule px-gutter pt-3 pb-4">
      <h3 class="mb-2">Views</h3>
      <div class="flex flex-wrap gap-2" role="group" aria-label="Views">
        {#each views as view (view.key)}
          <Toggle on={view.on} ontoggle={() => void view.run()}
            >{view.key}</Toggle
          >
        {/each}
      </div>
      {#if log.kinds !== undefined}
        <button
          type="button"
          class="mt-3 underline underline-offset-[0.2em]"
          onclick={() => take(clearing)}>Everything</button
        >
      {/if}
    </section>
  </Sheet>
{/if}

{#if log.refused !== undefined}
  <div role="status" class="px-gutter pt-2 text-danger">{log.refused}</div>
{/if}
