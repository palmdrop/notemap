<script lang="ts">
  import { client } from "$lib/client/client";
  import { width } from "$lib/frame/breakpoint";
  import { lasting } from "$lib/frame/lasting.svelte";
  import type { QuickMode } from "$lib/routing/quicking.svelte";

  import Manual from "./Manual.svelte";
  import RouteBox from "./RouteBox.svelte";
  import TemplateSheet from "./TemplateSheet.svelte";

  /**
   * The quick route: the route page's form in a box over the list when wide,
   * the templates in a sheet on a phone, or where an item went by hand.
   */
  let {
    item: id,
    mode = { kind: "route" },
    onclose,
  }: { item: string; mode?: QuickMode; onclose: () => void } = $props();

  const held = $derived(client.held(id));
  /** Kept while the box goes: what it published can still be read. */
  const item = lasting(() => $held);

  /** As it opened: a window made narrow keeps what was answered. */
  const boxed = width.wide;
</script>

{#if mode.kind === "manual"}
  <Manual item={id} record={mode.record} onmarked={mode.onmarked} {onclose} />
{:else if !boxed}
  <TemplateSheet item={id} {onclose} />
{:else if item.current !== undefined}
  <RouteBox item={item.current} {onclose} />
{/if}
