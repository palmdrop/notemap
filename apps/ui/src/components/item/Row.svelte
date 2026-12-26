<script lang="ts">
  import type { BatchAction, Item, ManualMark } from "@notemap/client";

  import Edit from "$components/item/Edit.svelte";
  import EditBar from "$components/item/EditBar.svelte";
  import { Editing } from "$components/item/editing.svelte";
  import Payload from "$components/item/Payload.svelte";
  import Routing from "$components/item/Routing.svelte";
  import Tags from "$components/item/Tags.svelte";
  import Uncovered from "$components/item/Uncovered.svelte";
  import Windowed from "$components/item/Windowed.svelte";
  import Box from "$components/primitives/blocks/Box.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Body from "$components/primitives/register/Body.svelte";
  import Rail from "$components/primitives/register/Rail.svelte";
  import Pending from "$components/primitives/marks/Pending.svelte";
  import Stamp from "$components/primitives/marks/Stamp.svelte";
  import Became from "$components/primitives/marks/Became.svelte";
  import ManualFields from "$components/quick/ManualFields.svelte";

  import { itemHref } from "$components/item/href";
  import { width } from "$lib/frame/breakpoint";
  import type { Firing } from "$lib/routing/firings.svelte";
  import { NOT_DELIVERED, REJECTED } from "$lib/log/action-log";
  import { editOnOpen, openItem } from "$lib/item/edit-on-open.svelte";
  import { lastOpened } from "$lib/item/last-opened.svelte";
  import { secondTap } from "$lib/input/pick";
  import { modality } from "$lib/input/modality.svelte";
  import { notices } from "$lib/status/notices.svelte";
  import { became, editable } from "$lib/item/lineage";
  import {
    bringIntoView,
    fade,
    following,
    leave,
    settled,
    slide,
  } from "$lib/motion/motion";
  import {
    ALONE,
    PLAINLY,
    pickedBy,
    type Picked,
  } from "$lib/batch/marking.svelte";
  import { Holding } from "$lib/input/holding.svelte";
  import { copyable } from "$lib/input/clipboard";
  import { client } from "$lib/client/client";
  import { copy } from "$lib/command/item";
  import {
    DISCARD,
    MANUAL,
    refusalFor,
    type ByHand,
  } from "$lib/routing/processing";
  import { aboutItem } from "$lib/item/excerpt";
  import { discard, manual as markManual } from "$lib/routing/quick";
  import { quick } from "$lib/routing/quicking.svelte";
  import { swiped } from "$lib/input/swiped.svelte";
  import { Swiping } from "$lib/input/swiping.svelte";
  import { recordsOf } from "$lib/routing/records.svelte";

  /**
   * One row, on either register. What became of an item is said in a word
   * where there is one, and in a line saying where it went: on the feed for
   * every row, on the queue only for a row held after a decision on it.
   */
  let {
    item,
    selected,
    marked = false,
    cursor = false,
    marking = false,
    onbatch,
    offline,
    surface,
    filter = [],
    terms = [],
    pendingSince,
    opens = false,
    dated = false,
    motion,
    firings = [],
    onselect,
    onprocess,
  }: {
    item: Item;
    selected: boolean;
    /** Marked for a batch: its tags are every marked row's. */
    marked?: boolean;
    /** Where the keys are while rows are being marked. */
    cursor?: boolean;
    /** The surface is marking rows, and a row left out of it has its tags fixed. */
    marking?: boolean;
    /** What a marked row's tags are changed through. */
    onbatch?: (action: BatchAction) => void;
    offline: boolean;
    /** On the item's own surface, its records are drawn beneath the row rather than said in it. */
    surface: "queue" | "feed" | "item";
    /** The tags the surface is read through, marked where the row carries them. */
    filter?: readonly string[];
    /** The terms the surface is searched by, highlighted where the row's words hold them. */
    terms?: readonly string[];
    /** When its work still to send began waiting, where it has any. */
    pendingSince?: number;
    /** The first row under a heading, laying its top edge on the heading's rule. */
    opens?: boolean;
    /** Under a heading wider than a day, so the row says its own. */
    dated?: boolean;
    /** Whether the list's latest change is one a read brought; absent, nothing moves. */
    motion?: { readonly still: boolean };
    /** Its routes in their windows, oldest first, said on the row as on the line, each with Cancel. */
    firings?: readonly Firing[];
    /** Absent where the row is the whole surface, and there is nothing to select it from. */
    onselect?: (how: Picked) => void;
    onprocess?: () => void;
  } = $props();

  const routed = $derived(surface !== "item");

  /**
   * The last delivery of this item the destination turned down, or the pool
   * gave up on, this session: on the queue the row says so in red.
   */
  const turned = $derived(
    surface === "queue"
      ? notices
          .pointingAt(itemHref(item.id))
          .findLast(
            (one) =>
              one.alarm === true &&
              (one.what === REJECTED || one.what === NOT_DELIVERED),
          )
      : undefined,
  );

  let editing = $state<Editing | undefined>(undefined);
  let row = $state<HTMLElement | undefined>(undefined);
  let tags = $state<Tags | undefined>(undefined);

  /** The row has been on screen, once. */
  let shown = $state(false);

  function onScreen(element: HTMLElement) {
    if (surface !== "feed" || typeof IntersectionObserver === "undefined") {
      return;
    }
    const watching = new IntersectionObserver((seen) => {
      if (seen.some((one) => one.isIntersecting)) {
        shown = true;
        watching.disconnect();
      }
    });
    watching.observe(element);
    return () => watching.disconnect();
  }

  const copies = $derived(copyable() && client.says(item) !== "");

  /** The pointer is over the row, where a marked row offers its `+`. */
  let pointed = $state(false);
  /** Pointed, and the pointer is what is in use: after a key a still pointer offers nothing. */
  const hovered = $derived(pointed && !modality.keys);

  // Only where the item's summary says there is something to read: the
  // selected row, and on the feed a row once it has been on screen, whose
  // line keeps the end of the path it went to.
  const records = recordsOf(
    () => (item.routing === undefined ? undefined : item.id),
    () => routed && !offline && (selected || (surface === "feed" && shown)),
  );

  /** Read now or once it is on screen: either way, what they will say has its room. */
  const awaiting = $derived(
    item.routing !== undefined &&
      routed &&
      !offline &&
      (selected || surface === "feed") &&
      !records.settled,
  );

  // Every row on the queue is unrouted, and a word saying so on each says
  // nothing; one held from an earlier read that the pool no longer counts as
  // work still wears what became of it.
  const finished = $derived(
    surface !== "queue" ||
      item.archived !== undefined ||
      item.routing !== undefined ||
      item.revisedInto.length > 0,
  );
  const word = $derived(finished ? became(item) : undefined);
  /** A sealed item is edited by revising it, which the queue never does. */
  const mayEdit = $derived(
    editable(item) || (surface !== "queue" && item.archived === undefined),
  );

  // The box's foot is where `close` and `save` are, so a row that loses the
  // selection has no way out of the editable shape and must not be left in it.
  $effect(() => {
    if (!selected || !mayEdit) editing = undefined;
  });

  /** Opens the tag chooser, for the key that asks for it. */
  export function tag(): void {
    tags?.add();
  }

  /** Manual open in place, where the mark's record line will stand. */
  let placing = $state(false);

  // Only the selected row is held once it is marked, and the fields are left
  // with the selection, as the tag line is.
  $effect(() => {
    if (!selected) placing = false;
  });

  /**
   * Opens Manual, for the key that asks for it: when wide in place, selecting
   * the row so that it is held with its record line once marked.
   */
  export function manual(): void {
    quick.manualIn(item.id, () => {
      if (!selected) onselect?.(PLAINLY);
      placing = true;
    });
  }

  async function mark(given: ManualMark): Promise<string | undefined> {
    const failed = await markManual(item.id, given, aboutItem(item));
    if (failed === undefined) placing = false;
    return failed;
  }

  /**
   * Opens the capture's editable shape, for the key that asks for it. On a
   * phone the words are edited on the item's own surface, never in the row.
   */
  export function edit(): void {
    if (!width.wide && surface !== "item") openEditing();
    else if (mayEdit && editing === undefined) {
      editing = new Editing(item, () => (editing = undefined));
    }
  }

  function openEditing(): void {
    openItem(item.id, true);
  }

  /** Whether the capture is drawn as its field, for the surface deciding what a key reaches. */
  export function isEditing(): boolean {
    return editing !== undefined;
  }

  /** How wide each action a swipe uncovers is, with room for its word under its icon. */
  const ACTION = 88;
  const swipes = $derived(
    !width.wide && !marking && surface !== "item" && onprocess !== undefined,
  );
  const swiping = new Swiping({
    id: () => item.id,
    swipes: () => swipes,
    shelves: () => swipes && surface === "queue",
    shelf: 2 * ACTION,
    onroute: () => onprocess?.(),
    ondecided: () => holding.letGo(),
  });

  /** The row last opened from this list, marked as the reader's place and not as a selection. */
  $effect(() => {
    if (surface !== "item" && (selected || marked)) lastOpened.clear();
  });

  const isLastOpened = $derived(
    surface !== "item" && !selected && !marked && lastOpened.id === item.id,
  );

  /**
   * A leaving row's block is paused, and goes on drawing what it left with,
   * the selection included: only the element itself can still be changed.
   */
  function unpick(): void {
    row?.classList.replace("bg-picked", "bg-paper");
  }

  function byHand(id: ByHand): void {
    swiped.shut();
    if (id === MANUAL) manual();
    else discard(item);
  }

  const holding = new Holding({
    holds: () => surface !== "item" && onselect !== undefined,
    onheld: () => {
      swiping.cancel();
      swiped.shut();
      onselect?.(ALONE);
    },
  });

  function swipeFrom(event: PointerEvent): void {
    // A sheet opened from the row is drawn over everything, and is not the row.
    if (event.target instanceof Element && event.target.closest("dialog")) {
      return;
    }
    holding.start(event);
    swiping.start(event);
  }

  /** The editable shape, for the bar that saves it. */
  export function editor(): Editing | undefined {
    return editing;
  }

  /**
   * A row being rewritten is not picked, nor processed, until that is left.
   * A click or tap selects the row, for its keys and its tags, and one on the
   * selected row opens it; ctrl or shift selects either way. On a phone a
   * second tap close behind the one that opened it opens it editing.
   */
  const picked = $derived(
    editing !== undefined
      ? undefined
      : !marking && surface !== "item"
        ? (how: Picked) => {
            if (how.toggle || how.range) onselect?.(how);
            else if (!selected && onselect !== undefined) onselect(how);
            else {
              openItem(item.id);
              if (!width.wide) secondTap(() => editOnOpen.ask(item.id));
            }
          }
        : onselect,
  );
  /** A tap that ends a hold has already done what the hold did. */
  const pick = $derived(
    picked === undefined
      ? undefined
      : (how: Picked) => {
          if (!holding.spent()) picked(how);
        },
  );
  const reach = $derived(
    editing !== undefined
      ? undefined
      : surface === "item"
        ? mayEdit
          ? edit
          : undefined
        : onprocess,
  );
  /** Only a phone has the double: when wide, `e` edits and `r` routes. */
  const doubleTap = $derived(
    width.wide || marking || editing !== undefined
      ? undefined
      : surface === "item"
        ? mayEdit
          ? edit
          : undefined
        : openEditing,
  );

  /** Brings the row into view, for the keys that walk the list. */
  export function reveal(): void {
    if (row !== undefined) bringIntoView(row, { headFirst: true });
  }

  // A file attached or removed grows or shrinks the row where it stands, which
  // can carry the row past either edge of the screen.
  let attached: number | undefined;
  $effect(() => {
    const count = editing?.attachments.length;
    const was = attached;
    attached = count;
    if (count === undefined || was === undefined || count === was) return;
    const moving = row?.parentElement;
    if (moving != null) {
      void settled(moving).then(() => {
        if (row !== undefined) bringIntoView(row);
      });
    }
  });
</script>

{#snippet facts()}
  {#each firings as firing (firing.record)}
    <Windowed {firing} {offline} />
  {/each}
  {#if firings.length === 0 && turned !== undefined}
    <!-- A delivery turned down after its window: the item is back, and says why. -->
    <p class="mt-2 flex items-start gap-2 text-small text-danger">
      <Icon name="route" class="mt-px size-4 flex-none" />
      <span
        >{turned.what} <b>{turned.subject}</b>{#if turned.why !== undefined}: {turned.why.replace(
            /,? ?back in the queue$/,
            "",
          )}{/if}</span
      >
    </p>
  {/if}
  {#if word !== undefined}
    <Became {word} />
  {/if}

  {#if width.wide || selected || (item.tags ?? []).length > 0 || editing !== undefined}
    <div>
      <Tags
        bind:this={tags}
        {item}
        {filter}
        {editing}
        addable={selected ||
          (marked && (cursor || hovered)) ||
          (hovered && width.wide && !marking && surface !== "item")}
        fixed={marking && !marked}
        onbatch={marked ? onbatch : undefined}
        stacked={false}
      />
    </div>
  {/if}

  <!-- A route in its window is said in its own box, so it takes no room here. -->
  {#if finished && routed && (surface !== "queue" || firings.length === 0)}
    <Routing
      summary={item.routing}
      records={records.all}
      {awaiting}
      onundone={() => records.reread()}
    />
  {/if}

  {#if placing}
    <ManualFields
      id="manual-{item.id}"
      inPlace
      onmark={mark}
      onclose={() => (placing = false)}
    />
  {/if}

  {#if records.refused !== ""}
    <div role="status" class="mt-2 text-danger">{records.refused}</div>
  {/if}
{/snippet}

<!-- One element on the register's own tracks, so the row has a height of its
     own and the columns stay in register with every other row: the outer box
     is what moves, the inner what its height follows. -->
<div
  class="relative col-span-full grid grid-cols-subgrid"
  in:slide={{ fade: true, still: motion?.still ?? true }}
  out:leave={{ still: motion?.still ?? true }}
  onoutrostart={unpick}
  {@attach following}
>
  <Uncovered
    uncovers={swiping.uncovers}
    shelved={swiping.shelved}
    action={ACTION}
    worded
    refused={(id) => refusalFor(id, item, offline)}
    onbyhand={byHand}
  />
  <!-- Where the pointer is decides whether a marked row offers its `+`, and,
       when wide, whether the row offers Route beside its words. -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    bind:this={row}
    data-row={item.id}
    {@attach onScreen}
    data-marked={marked ? "" : undefined}
    data-opens={opens ? "" : undefined}
    data-last-opened={surface !== "item" && lastOpened.id === item.id
      ? ""
      : undefined}
    data-headed=""
    onpointerenter={() => (pointed = true)}
    onpointerleave={() => (pointed = false)}
    onpointerdown={swipeFrom}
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
    style:translate={swiping.offset === 0
      ? undefined
      : `${String(swiping.offset)}px 0`}
    style:--glide={swiping.glide}
    class="relative col-span-full grid min-h-row scroll-mt-held grid-cols-subgrid self-start border-b border-rule {swipes
      ? 'touch-pan-y'
      : ''} {swiping.moving
      ? 'transition-[background-color] duration-(--duration-short) ease-fade'
      : swipes
        ? '[transition:background-color_var(--duration-short)_var(--ease-fade),translate_var(--glide,var(--duration-long))_var(--ease-glide)]'
        : 'transition-[background-color,translate] duration-(--duration-short) ease-fade'} has-[[data-stamp]:focus-visible]:outline-2 has-[[data-stamp]:focus-visible]:-outline-offset-2 has-[[data-stamp]:focus-visible]:outline-ink {cursor &&
    modality.keys
      ? 'outline-1 -outline-offset-1 outline-ink'
      : ''} {marked
      ? 'bg-chosen'
      : surface !== 'item' && selected
        ? 'bg-picked'
        : (hovered && width.wide && onprocess !== undefined) || isLastOpened
          ? 'bg-hover'
          : swipes
            ? 'bg-paper'
            : ''}"
  >
    <Rail {selected} {marked} {cursor} onpick={pick} onreach={doubleTap}>
      <Stamp
        at={item.createdAt}
        date={dated ? "short" : "none"}
        opened={selected}
        {marked}
        {marking}
        onopen={onselect === undefined
          ? undefined
          : (event) =>
              // When wide the time selects the row in place, for the keys;
              // anywhere else on it opens the item beside.
              width.wide
                ? onselect?.(pickedBy(event))
                : pick?.(pickedBy(event))}
      />
      {#if marking}
        <span class="mt-2 block" aria-hidden="true">
          <Icon
            name={marked ? "circle-check" : "circle"}
            class="size-6 {marked ? 'text-ink' : 'text-rule'}"
          />
        </span>
      {:else if width.wide && surface !== "item" && onselect !== undefined}
        <!-- Held while it is not drawn: a stamp of two lines and the circle
             are taller than a row's least height. -->
        <button
          type="button"
          title="Select (space)"
          aria-label="Select"
          aria-hidden={!hovered || undefined}
          tabindex={hovered ? undefined : -1}
          disabled={!hovered}
          class="mt-2 block {hovered ? '' : 'invisible'}"
          onclick={(event) => {
            event.stopPropagation();
            onselect?.(ALONE);
          }}
        >
          <Icon name="circle" class="size-6 text-rule" />
        </button>
      {/if}
    </Rail>

    {#snippet copyBox()}
      {#if copies}
        <Box icon="copy" title="Copy (c)" onclick={() => void copy(item)}
          ><span class="sr-only">Copy</span></Box
        >
      {/if}
    {/snippet}

    {#snippet copyBeside()}
      {#if hovered && width.wide && !marking && editing === undefined && !placing}
        <span transition:fade class="flex justify-end">
          {@render copyBox()}
        </span>
      {/if}
    {/snippet}

    {#snippet routeBeside()}
      {#if hovered && width.wide && !marking && !placing && reach !== undefined && surface === "queue"}
        {@const manualRefused = refusalFor(MANUAL, item, offline)}
        {@const discardRefused = refusalFor(DISCARD, item, offline)}
        <span transition:fade class="flex justify-end gap-1">
          {@render copyBox()}
          <Box
            icon="check"
            title={manualRefused ?? "Manual (m)"}
            disabled={manualRefused !== undefined}
            onclick={() => byHand(MANUAL)}
            ><span class="sr-only">Manual</span></Box
          >
          <Box
            icon="trash"
            danger
            title={discardRefused ?? "Discard (shift+d)"}
            disabled={discardRefused !== undefined}
            onclick={() => byHand(DISCARD)}
            ><span class="sr-only">Discard</span></Box
          >
          <Box icon="route" title="Route (r)" onclick={reach}>Route</Box>
        </span>
      {/if}
    {/snippet}

    <Body
      {selected}
      onpick={pick}
      onreach={doubleTap}
      aside={surface === "queue" && onprocess !== undefined
        ? routeBeside
        : surface === "feed"
          ? copyBeside
          : undefined}
      holds={surface === "queue" ? "several" : "one"}
    >
      {#if editing !== undefined}
        <Edit {editing} />
      {:else}
        <Payload {item} {terms} />
      {/if}
      {@render facts()}
    </Body>

    {#if pendingSince !== undefined}
      <!-- The waiting dot, in the row's corner. -->
      <span class="absolute top-5 right-gutter leading-none">
        <Pending since={pendingSince} inline />
      </span>
    {/if}

    {#if selected && editing !== undefined}
      <div data-foot class="col-span-full row-start-2" transition:fade>
        <EditBar {item} {editing} />
      </div>
    {/if}
  </div>
</div>
