<script lang="ts">
  import type { Snippet } from "svelte";

  import Gutter from "$components/primitives/marks/Gutter.svelte";
  import type { Picked } from "$lib/batch/marking.svelte";
  import { doubled, pickable, unselecting } from "$lib/input/pick";

  let {
    selected = false,
    marked = false,
    cursor = false,
    onpick,
    onreach,
    children,
  }: {
    /** Marks the rail of the selected row, which a surface finds it by. */
    selected?: boolean;
    /** Marked for a batch, with the gutter's bar. */
    marked?: boolean;
    /** Where the keys are while rows are being marked. */
    cursor?: boolean;
    onpick?: (how: Picked) => void;
    /** Somewhere to go rather than something to do. */
    onreach?: () => void;
    /** Absent where nothing is known yet to put in it: the rule still runs. */
    children?: Snippet;
  } = $props();
</script>

<!-- The stamp inside is the accessible way in; this is only reach. -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  onclick={onpick === undefined ? undefined : pickable(onpick)}
  onmousedown={onpick === undefined ? undefined : unselecting}
  ondblclick={onreach === undefined ? undefined : doubled(onreach)}
  data-rail
  data-selected={selected ? "" : undefined}
  class="relative col-start-1 min-w-0 py-4 pl-gutter text-time
    {onpick === undefined ? '' : 'cursor-pointer'}"
>
  <Gutter {marked} {cursor} />
  {@render children?.()}
</div>
