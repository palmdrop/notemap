<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import type { Step } from "$lib/templates/asked";
  import { width } from "$lib/frame/breakpoint";
  import { growsWith } from "$lib/motion/growing.svelte";
  import { fade, fromFoot, rise } from "$lib/motion/motion";
  import { triggerName } from "$lib/templates/trigger";

  import Offer from "./Offer.svelte";
  import type { Row } from "./offer";

  let {
    id,
    tag,
    template,
    step,
    rows,
    at,
    draft = $bindable(),
    onkeydown,
    onhover,
    ontake,
    onleave,
  }: {
    id: string;
    tag: string;
    /** The template the tag applies. */
    template: string | undefined;
    /** The field asked; absent while what the tag asks is found out. */
    step: Step | undefined;
    rows: readonly Row[];
    at: number | undefined;
    draft: string;
    onkeydown: (event: KeyboardEvent) => void;
    onhover: (index: number) => void;
    ontake: (row: Row) => void;
    /** Put away unanswered: the tag stays off. */
    onleave: () => void;
  } = $props();

  let panel = $state<HTMLElement | null>(null);
  growsWith(
    () => panel,
    () => rows,
  );

  const asking = (node: Element) => (width.wide ? rise(node) : fromFoot(node));

  const active = $derived(
    at !== undefined && rows[at] !== undefined ? `${id}-tag-${at}` : undefined,
  );
</script>

<!-- Asking for a value it is the quick route's shape: a sheet across a
     phone's foot, a dialog in the middle of a wide window, over a veil, with
     a field of its own for a typed answer. Closing it leaves the tag off. -->
<div
  role="dialog"
  aria-modal="true"
  aria-labelledby="{id}-step-title"
  class="fixed inset-x-0 top-[var(--visible-top,0px)] z-50 flex h-[var(--visible-height,100dvh)] items-end justify-center wide:items-center"
>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="absolute inset-0 bg-veil"
    transition:fade|global
    onmousedown={(event) => {
      event.preventDefault();
      onleave();
    }}
  ></div>
  <div
    bind:this={panel}
    transition:asking|global
    class="relative max-h-[70%] w-full overflow-y-auto rounded-t-control border-t border-rule bg-paper wide:w-[26rem] wide:rounded-control wide:border"
  >
    <div id="{id}-step">
      <div
        class="flex min-h-bar items-center justify-between gap-3 border-b border-rule pl-gutter"
      >
        <span
          id="{id}-step-title"
          class="inline-flex items-center gap-2 font-display text-title lowercase"
          ><Icon name="route" />{triggerName(tag)}</span
        >
        <button
          type="button"
          aria-label="Leave the tag off"
          onmousedown={(event) => event.preventDefault()}
          onclick={onleave}
          class="grid min-h-target min-w-target place-items-center"
        >
          <Icon name="close" />
        </button>
      </div>
      <div class="px-gutter py-3">
        <span class="block">{template}</span>
        {#if step === undefined}
          <small class="block text-small text-muted"><Asking /></small>
        {:else}
          <small class="block text-small text-muted"
            >{step.label}{#if step.default !== undefined}, default {step.default}{/if}</small
          >
        {/if}
      </div>
    </div>
    <!-- Drawn and given the caret as the tag is taken, before what it asks
         is known, so what is typed meanwhile is seen where it will be used. -->
    <div class="border-b border-rule px-gutter pb-3">
      <input
        {@attach (node) => node.focus({ preventScroll: true })}
        bind:value={draft}
        {onkeydown}
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        aria-label={step?.label ?? template ?? tag}
        aria-busy={step === undefined}
        placeholder={step?.default ?? ""}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={step !== undefined && rows.length > 0}
        aria-controls={step === undefined ? undefined : `${id}-tags`}
        aria-activedescendant={step === undefined ? undefined : active}
        aria-describedby="{id}-step"
        class="min-h-11 w-full rounded-control border border-rule bg-tag px-3 caret-ink outline-none placeholder:text-muted focus:border-ink"
      />
    </div>
    {#if step !== undefined}
      <Offer {id} {rows} {at} label={step.label} values {onhover} {ontake} />
    {/if}
  </div>
</div>
