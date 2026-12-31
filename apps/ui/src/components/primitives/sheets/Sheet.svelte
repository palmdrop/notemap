<script lang="ts">
  import type { Snippet } from "svelte";

  import { publishesTo } from "$lib/command/stack.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { keyboard } from "$lib/input/keyboard.svelte";
  import { modal } from "$lib/input/modal";
  import { fade, fromFoot, fromSide, rise } from "$lib/motion/motion";
  import Icon from "$components/primitives/icon/Icon.svelte";

  /**
   * A sheet rising from the foot over a veil, on a phone. When wide it is a
   * panel at the right, or a dialog in the middle for a quick choice. Closed
   * by its ×, by `esc`, and by a press on the veil; `onclose` is told once
   * and the caller removes it. With the keyboard up on a phone the foot gives
   * way, and `main`, its main action, stands in the head beside the ×.
   * What is drawn in it may publish commands, which are then the only ones live.
   */
  let {
    title,
    wide = "panel",
    tall = false,
    first,
    asks = (go) => go(),
    onclose,
    children,
    foot,
    main,
  }: {
    title: string;
    /** `form` is a dialog with room for one, whose content scrolls itself. */
    wide?: "panel" | "dialog" | "form";
    /** On a phone, as tall as a sheet goes from the start, rather than as tall as what it holds. */
    tall?: boolean;
    /** What has the focus as it opens, where that is not the sheet itself. */
    first?: (dialog: HTMLDialogElement) => HTMLElement | null;
    /** Asked before a person closes it, and calls back where it may go. */
    asks?: (go: () => void) => void;
    onclose: () => void;
    children: Snippet;
    /** A bar docked at the sheet's foot: Reset and Show, Apply. */
    foot?: Snippet;
    main?: { readonly label: string; readonly onclick: () => void };
  } = $props();

  const id = $props.id();

  const form = $derived(width.wide ? wide : "sheet");

  const headed = $derived(
    main !== undefined && form === "sheet" && keyboard.up,
  );

  let box = $state<HTMLDialogElement | undefined>(undefined);
  publishesTo(() => box);

  const opened = modal(
    (dialog) => first?.(dialog) ?? dialog.querySelector<HTMLElement>("section"),
  );

  let closed = false;
  function close(): void {
    if (closed) return;
    closed = true;
    onclose();
  }

  function leave(): void {
    asks(close);
  }

  const placed = $derived(
    form === "sheet"
      ? `inset-x-0 bottom-0 border-t ${tall ? "h-[85%]" : "max-h-[85%]"}`
      : form === "panel"
        ? "inset-y-0 right-0 w-[min(var(--spacing-panel),100vw)] border-l"
        : form === "form"
          ? "top-[5%] left-1/2 max-h-[86%] w-[min(32rem,calc(100vw-2rem))] -translate-x-1/2 rounded-[0.75rem] border"
          : "top-[12vh] left-1/2 max-h-[76vh] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-[0.75rem] border",
  );

  function moving(node: Element) {
    return form === "sheet"
      ? fromFoot(node)
      : form === "panel"
        ? fromSide(node, { side: "right" })
        : rise(node);
  }
</script>

<dialog
  bind:this={box}
  {@attach opened}
  aria-labelledby="{id}-title"
  data-sheet={form}
  oncancel={(event) => {
    event.preventDefault();
    leave();
  }}
  onclose={close}
  class="fixed inset-x-0 top-[var(--visible-top,0px)] m-0 h-[var(--visible-height,100dvh)] max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div transition:fade class="absolute inset-0 bg-veil" onclick={leave}></div>
  <section
    tabindex="-1"
    transition:moving
    class="absolute flex flex-col overflow-y-auto border-rule bg-paper outline-none {placed}"
  >
    <header
      class="flex min-h-bar items-center justify-between border-b border-rule pr-1 pl-gutter"
    >
      <h2 id="{id}-title" class="font-display text-title font-normal">
        {title}
      </h2>
      <div class="flex items-center gap-1">
        {#if headed && main !== undefined}
          <button
            type="button"
            onmousedown={(event) => event.preventDefault()}
            onclick={main.onclick}
            class="min-h-9 rounded-control border border-ink bg-ink px-4 text-paper active:bg-muted"
          >
            {main.label}
          </button>
        {/if}
        <button
          type="button"
          onclick={leave}
          class="grid min-h-target min-w-target place-items-center"
        >
          <Icon name="close" label="Close" />
        </button>
      </div>
    </header>
    <div
      class="min-h-0 flex-1 {form === 'form'
        ? 'flex flex-col'
        : 'overflow-y-auto'}"
    >
      {@render children()}
    </div>
    {#if foot !== undefined && !headed}
      {@render foot()}
    {/if}
  </section>
</dialog>
