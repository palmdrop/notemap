<script lang="ts">
  import type { Snippet } from "svelte";

  import { growsWith } from "$lib/motion/growing.svelte";
  import { pinned, slide } from "$lib/motion/motion";

  /**
   * An offer hung under a line, over whatever is beneath it. Hung from the line
   * where the browser can tie it there, and from the start of its container's
   * row where it cannot, so callers make that container relative. It grows and
   * shrinks as its rows change, and the box a row grows in lets it hang past
   * its edge.
   */
  let {
    anchor,
    rows,
    children,
  }: {
    /** The `anchor-name` of the line it hangs from. */
    anchor: string;
    /** What it holds, each change of which it grows into. */
    rows: unknown;
    children: Snippet;
  } = $props();

  let panel = $state<HTMLElement | null>(null);
  growsWith(
    () => panel,
    () => rows,
  );

  const hung = (node: Element) => slide(node, { magnitude: "short" });
  const unhung = (node: HTMLElement) => pinned(node, { magnitude: "short" });
</script>

<!-- Rows taken on `mousedown` with the default prevented, so taking one never
     blurs the line out from under the click. -->
<div
  class="offer z-30"
  data-hangs=""
  style="position-anchor: {anchor}"
  in:hung|global
  out:unhung|global
  onoutrostart={(event) => event.currentTarget.removeAttribute("data-hangs")}
>
  <div
    bind:this={panel}
    class="my-1 max-h-72 w-max max-w-[min(22rem,calc(100vw-2*var(--spacing-gutter)))] min-w-56 overflow-y-auto rounded-control border border-rule bg-paper"
  >
    {@render children()}
  </div>
</div>
