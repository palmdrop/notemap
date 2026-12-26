<script lang="ts">
  import type { Item } from "@notemap/client";

  import Uncovered from "$components/item/Uncovered.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Gutter from "$components/primitives/marks/Gutter.svelte";
  import Stamp from "$components/primitives/marks/Stamp.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { Holding } from "$lib/input/holding.svelte";
  import { highlighting } from "$lib/item/highlighting";
  import { ALONE, pickedBy, type Picked } from "$lib/batch/marking.svelte";
  import { modality } from "$lib/input/modality.svelte";
  import { pickable, unselecting } from "$lib/input/pick";
  import { MANUAL, refusalFor, type ByHand } from "$lib/routing/processing";
  import { discard } from "$lib/routing/quick";
  import { quick } from "$lib/routing/quicking.svelte";
  import { swiped } from "$lib/input/swiped.svelte";
  import { Swiping } from "$lib/input/swiping.svelte";
  import { triggerName } from "$lib/templates/trigger";

  /**
   * One line of the index: the stamp, the first words, the tags. On a phone it
   * swipes as a row does, saying what it uncovers by icon alone, and a hold
   * selects it as a row's does.
   */
  let {
    item,
    said,
    tags,
    selected,
    marked,
    cursor,
    dated,
    marking,
    shelves,
    offline,
    terms = [],
    stamp = $bindable(),
    onselect,
    onprocess,
  }: {
    item: Item;
    said: string;
    tags: readonly { readonly name: string; readonly fires: boolean }[];
    selected: boolean;
    marked: boolean;
    cursor: boolean;
    /** Under a heading wider than a day, so the line says its own. */
    dated: boolean;
    marking: boolean;
    /** Whether a swipe right stands the line open on Manual and Discard. */
    shelves: boolean;
    offline: boolean;
    /** The terms the surface is searched by, highlighted where the line's words hold them. */
    terms?: readonly string[];
    stamp?: HTMLElement | null;
    onselect: (how: Picked) => void;
    onprocess: () => void;
  } = $props();

  // A prop read off a store counts as changed at every emission, even when it
  // is the same array; the highlight is taken again only for new terms.
  const searched = $derived(terms);

  /** An action's width beside a line one row of words tall: room for an icon. */
  const ACTION = 56;
  const swipes = $derived(!width.wide && !marking);
  const swiping = new Swiping({
    id: () => item.id,
    swipes: () => swipes,
    shelves: () => swipes && shelves,
    shelf: 2 * ACTION,
    onroute: () => onprocess(),
    ondecided: () => holding.letGo(),
  });

  const holding = new Holding({
    holds: () => true,
    onheld: () => {
      swiping.cancel();
      swiped.shut();
      onselect(ALONE);
    },
  });

  function byHand(id: ByHand): void {
    swiped.shut();
    if (id === MANUAL) quick.manual(item.id);
    else discard(item);
  }
</script>

<div class="relative col-span-full grid grid-cols-subgrid">
  <Uncovered
    uncovers={swiping.uncovers}
    shelved={swiping.shelved}
    action={ACTION}
    worded={false}
    refused={(id) => refusalFor(id, item, offline)}
    onbyhand={byHand}
  />
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    data-line={item.id}
    class="relative col-span-full grid cursor-pointer grid-cols-subgrid border-b border-rule {swipes
      ? 'touch-pan-y'
      : ''} {swiping.moving
      ? 'transition-[background-color] duration-(--duration-short) ease-fade'
      : swipes
        ? '[transition:background-color_var(--duration-short)_var(--ease-fade),translate_var(--glide,var(--duration-long))_var(--ease-glide)]'
        : 'transition-[background-color] duration-(--duration-short) ease-fade'} {cursor &&
    modality.keys
      ? 'outline-1 -outline-offset-1 outline-ink'
      : ''} {marked
      ? 'bg-chosen'
      : selected
        ? 'bg-picked'
        : swipes
          ? 'bg-paper'
          : ''}"
    onpointerdown={(event) => {
      holding.start(event);
      swiping.start(event);
    }}
    onpointermove={(event) => swiping.move(event)}
    onpointerup={() => {
      holding.letGo();
      swiping.end();
    }}
    onpointercancel={() => {
      swiping.cancel();
      holding.letGo();
    }}
    onclickcapture={swiping.clicked}
    onclick={pickable((how) => {
      if (!holding.spent()) onselect(how);
    })}
    onmousedown={unselecting}
    style:translate={swiping.offset === 0
      ? undefined
      : `${String(swiping.offset)}px 0`}
    style:--glide={swiping.glide}
  >
    <span class="absolute inset-y-0 left-0">
      <Gutter {marked} {cursor} />
    </span>
    <span
      bind:this={stamp}
      class="scroll-mt-held py-2 pl-gutter text-time whitespace-nowrap"
    >
      <Stamp
        at={item.createdAt}
        date={dated ? "short" : "none"}
        onopen={(event) => onselect(pickedBy(event))}
        {marked}
        {marking}
        inline
      />
    </span>
    <!-- Drawn afresh with the words, so the highlight is taken again in the
         node that replaces the one it pointed into. -->
    {#key said}
      <span
        class="min-w-0 overflow-hidden py-2 text-ellipsis whitespace-nowrap"
        {@attach highlighting(searched)}
      >
        {said}
      </span>
    {/key}
    <span class="py-2 pr-gutter text-right whitespace-nowrap max-wide:hidden">
      <span class="inline-flex gap-1">
        {#each tags as tag (tag.name)}
          {@const name = tag.fires ? triggerName(tag.name) : tag.name}
          <span
            class="inline-flex min-h-6 items-center gap-1 rounded-tag border border-tag-line bg-tag px-1.5 text-small text-tag-ink"
          >
            {#if tag.fires}<Icon name="route" class="size-3.5" />{:else}<span
                aria-hidden="true">#</span
              >{/if}{name}
          </span>
        {/each}
      </span>
    </span>
  </div>
</div>
