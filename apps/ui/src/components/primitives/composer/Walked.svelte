<script lang="ts">
  import type { Snippet } from "svelte";

  import { modality } from "$lib/input/modality.svelte";
  import { spendPress } from "$lib/input/pick";

  /**
   * One row of a list a **line** walks, as opposed to one a pointer clicks.
   *
   * Not `Option`, and the difference is the focus: `Option` is a `<button>`, so
   * taking one moves focus onto it. A control whose `↑↓` walk is published
   * through `aria-activedescendant` needs the caret to stay in its input, which
   * is why this is a `div` taken on `mousedown` with the default prevented.
   *
   * `on` is the row the walk has landed on, bold, with `aria-selected`; `along`
   * is bold too but carries no selection — the trail the line names, drawn down
   * to the note; `held` is the row whose value the field already holds,
   * underlined. All three are independent: the walk can pass over a row that is
   * held, or sit on one that is not on the trail at all.
   */
  let {
    id,
    on = false,
    along = false,
    held = false,
    selected,
    disabled = false,
    indent = 0,
    ontake,
    onhover,
    children,
  }: {
    /** Set only on the row the walk is on, which is what the line points at. */
    id?: string;
    on?: boolean;
    /** The trail the line names, bold independent of `on`. */
    along?: boolean;
    held?: boolean;
    /**
     * Where a list holds a selection of its own, several rows at once, apart
     * from the one the walk is on. Absent, the walked row is the selected one.
     */
    selected?: boolean;
    disabled?: boolean;
    /** Depth in a hierarchy, in list steps. Flat lists leave it at zero. */
    indent?: number;
    ontake: () => void;
    /** The pointer moving onto the row or within it, and not the row moving under the pointer. */
    onhover?: () => void;
    children: Snippet;
  } = $props();

  function hovered(): void {
    if (!modality.resting) onhover?.();
  }
</script>

<div
  {id}
  role="option"
  tabindex="-1"
  aria-selected={selected ?? on}
  aria-disabled={disabled ? "true" : undefined}
  data-walk={on ? "on" : along ? "along" : undefined}
  data-held={held ? "" : undefined}
  style={indent === 0 ? undefined : `padding-left: ${indent * 1.1}rem`}
  class="cursor-default data-held:underline data-walk:font-semibold"
  onmousedown={(event) => {
    event.preventDefault();
    if (disabled) return;
    spendPress();
    ontake();
  }}
  onmouseenter={hovered}
  onmousemove={hovered}
>
  {@render children()}
</div>
