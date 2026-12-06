<script lang="ts">
  import { untrack } from "svelte";

  import type { BatchAction, Item } from "@notemap/client";

  import Edit from "$components/item/Edit.svelte";
  import EditBar from "$components/item/EditBar.svelte";
  import { Editing } from "$components/item/editing.svelte";
  import Payload from "$components/item/Payload.svelte";
  import Routing from "$components/item/Routing.svelte";
  import Tags from "$components/item/Tags.svelte";
  import Windowed from "$components/item/Windowed.svelte";
  import Box from "$components/primitives/blocks/Box.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Body from "$components/primitives/register/Body.svelte";
  import Rail from "$components/primitives/register/Rail.svelte";
  import Cached from "$components/primitives/marks/Cached.svelte";
  import Pending from "$components/primitives/marks/Pending.svelte";
  import Stamp from "$components/primitives/marks/Stamp.svelte";
  import Became from "$components/primitives/marks/Became.svelte";

  import { itemHref } from "$components/item/href";
  import { width } from "$lib/breakpoint";
  import type { Firing } from "$lib/firings.svelte";
  import { NOT_DELIVERED, REJECTED } from "$lib/action-log";
  import { editOnOpen, openItem } from "$lib/edit-on-open.svelte";
  import { lastOpened } from "$lib/last-opened.svelte";
  import { secondTap } from "$lib/pick";
  import { modality } from "$lib/modality.svelte";
  import { notices } from "$lib/notices.svelte";
  import { became, editable } from "$lib/lineage";
  import {
    bringIntoView,
    duration,
    fade,
    following,
    leave,
    settled,
    slide,
  } from "$lib/motion";
  import { pickedBy, type Picked } from "$lib/marking.svelte";
  import { noteHeld } from "$lib/held-hint.svelte";
  import { copyable } from "$lib/clipboard";
  import { client } from "$lib/client";
  import { copy } from "$lib/command/item";
  import { DISCARD, MANUAL, refusalFor, type ByHand } from "$lib/processing";
  import { discard, manual } from "$lib/quick";
  import { swiped } from "$lib/swiped.svelte";
  import {
    FLICK_WINDOW,
    flickOf,
    glideMs,
    readingOf,
    speedOf,
    type Reading,
    type Sample,
  } from "$lib/swipe";
  import { recordsOf } from "$lib/records.svelte";
  import { undrainedSince } from "$lib/undrained-since";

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
    pending = false,
    opens = false,
    cached = false,
    motion,
    foot = true,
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
    pending?: boolean;
    /** The first row under a heading, laying its top edge on the heading's rule. */
    opens?: boolean;
    /** Drawn from what this client holds rather than from the pool's answer. */
    cached?: boolean;
    /** Whether the list's latest change is one a read brought; absent, nothing moves. */
    motion?: { readonly still: boolean };
    /** Its routes in their windows, oldest first, said on the row as on the line, each with Cancel. */
    firings?: readonly Firing[];
    /** Whether a selected row draws its actions under it; the item view docks its own. */
    foot?: boolean;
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
      ? notices.history.findLast(
          (one) =>
            one.alarm === true &&
            one.href === itemHref(item.id) &&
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

  /**
   * A swipe left on a row opens the quick route, the row following the
   * finger. On the queue a swipe right stands the row open on Manual and
   * Discard, until one is taken, the row is tapped or the list moves. One that
   * starts within the edge's 24px is the system's back gesture, not the row's.
   * A touch read as a scroll leaves the row where it is until it lifts.
   */
  const EDGE = 24;
  const ENOUGH = 80;
  /** How far a row swiped right stands open: two actions of 88px. */
  const SHELF = 176;
  type Swipe = {
    readonly from: Sample;
    readonly base: number;
    readonly dx: number;
    readonly reading: Reading;
    /** Where the finger was when it became a swipe: the row moves from there, not with a jump. */
    readonly follows?: number;
    /** The start, and the moments the flick is read from. */
    readonly samples: readonly Sample[];
  };
  let swipe = $state<Swipe | undefined>(undefined);
  const swipes = $derived(
    !width.wide && !marking && surface !== "item" && onprocess !== undefined,
  );
  const shelves = $derived(swipes && surface === "queue");
  const shelved = $derived(shelves && swiped.id === item.id);
  const offset = $derived(swipe?.dx ?? (shelved ? SHELF : 0));

  /** How long the glide to rest takes, timed as the row is let go. */
  let glideFor = $state<number | undefined>(undefined);
  /** Where a row let go set out from: what it uncovered stays under it until it is home. */
  let gliding = $state<number | undefined>(undefined);
  const uncovers = $derived(offset !== 0 ? offset : (gliding ?? 0));
  let rested = 0;
  let glided: ReturnType<typeof setTimeout> | undefined;
  let timed: ReturnType<typeof setTimeout> | undefined;

  $effect.pre(() => {
    const now = offset;
    const was = rested;
    rested = now;
    untrack(() => {
      clearTimeout(glided);
      const home =
        now === 0 && was !== 0 && swipe === undefined && duration("long") > 0;
      gliding = home ? was : undefined;
      if (home) {
        glided = setTimeout(
          () => (gliding = undefined),
          glideFor ?? duration("long"),
        );
      }
    });
  });

  $effect(() => () => {
    clearTimeout(glided);
    clearTimeout(timed);
  });

  /** The row last opened from this list, marked as the reader's place and not as a selection. */
  $effect(() => {
    if (surface !== "item" && (selected || marked)) lastOpened.clear();
  });

  const isLastOpened = $derived(
    surface !== "item" && !selected && !marked && lastOpened.id === item.id,
  );

  function byHand(id: ByHand): void {
    swiped.shut();
    if (id === MANUAL) void manual(item);
    else discard(item);
  }

  /**
   * Holding a row selects it, and starts selecting: the first time a row is
   * held the list says so once. The press that follows the hold is not a tap.
   */
  const HOLD = 500;
  let holding: ReturnType<typeof setTimeout> | undefined;
  let held = false;

  function holdFrom(event: PointerEvent): void {
    // A finger or a pen has no ctrl and no hover, at any width.
    if (
      event.pointerType === "mouse" ||
      surface === "item" ||
      onselect === undefined
    )
      return;
    held = false;
    clearTimeout(holding);
    holding = setTimeout(() => {
      held = true;
      swipe = undefined;
      swiped.shut();
      onselect?.({ toggle: true, range: false });
      noteHeld();
    }, HOLD);
  }

  function letGo(): void {
    clearTimeout(holding);
    holding = undefined;
  }

  /** A tap on one row while another stands open only puts that one back. */
  let swallowing = false;

  function swipeFrom(event: PointerEvent): void {
    // A sheet opened from the row is drawn over everything, and is not the row.
    if (event.target instanceof Element && event.target.closest("dialog")) {
      return;
    }
    holdFrom(event);
    if (!swipes || event.pointerType === "mouse") return;
    swallowing = swiped.id !== undefined && !shelved;
    if (swallowing) swiped.shut();
    const x = event.clientX;
    if (x < EDGE || x > window.innerWidth - EDGE) return;
    const base = shelved ? SHELF : 0;
    const from = sampled(event);
    swipe = { from, base, dx: base, reading: "undecided", samples: [from] };
  }

  function sampled(event: PointerEvent): Sample {
    return { x: event.clientX, y: event.clientY, t: event.timeStamp };
  }

  function swipeAlong(event: PointerEvent): void {
    if (swipe === undefined || swipe.reading === "scroll") return;
    const at = sampled(event);
    const reading =
      swipe.reading === "undecided" ? readingOf(swipe.from, at) : swipe.reading;
    if (reading !== "undecided") letGo();
    if (reading === "scroll") {
      swipe = { ...swipe, reading, dx: swipe.base };
      return;
    }
    const samples = [
      swipe.from,
      ...swipe.samples.slice(1).filter((one) => one.t >= at.t - FLICK_WINDOW),
      at,
    ];
    if (reading === "undecided") {
      swipe = { ...swipe, samples };
      return;
    }
    const follows = swipe.follows ?? at.x;
    const moved = at.x - follows;
    swipe = {
      ...swipe,
      reading,
      follows,
      samples,
      // From an open row a drag left only puts it back.
      dx: Math.max(
        swipe.base > 0 ? 0 : -Infinity,
        Math.min(shelves ? SHELF : 0, swipe.base + moved),
      ),
    };
  }

  function swipeEnd(): void {
    letGo();
    const was = swipe;
    swipe = undefined;
    if (was === undefined) return;
    const flick = was.reading === "swipe" ? flickOf(was.samples) : 0;
    const open = was.base > 0;
    if (was.dx <= -ENOUGH || (!open && flick === -1)) {
      swiped.shut();
      onprocess?.();
    } else if (
      shelves &&
      flick !== -1 &&
      (flick === 1 || was.dx >= was.base + (open ? -ENOUGH : ENOUGH))
    ) {
      swiped.open(item.id);
    } else if (shelved) {
      swiped.shut();
    }
    const rest = shelves && swiped.id === item.id ? SHELF : 0;
    glideFor = glideMs(rest - was.dx, speedOf(was.samples));
    clearTimeout(timed);
    timed = setTimeout(() => (glideFor = undefined), glideFor);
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
          if (held) {
            held = false;
            return;
          }
          picked(how);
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
  /** Only a phone has the double: when wide, `e` edits and `p` routes. */
  const doubleTap = $derived(
    width.wide || editing !== undefined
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

  {#if cached}
    <Cached />
  {/if}

  {#if width.wide || selected || (item.tags ?? []).length > 0 || editing !== undefined}
    <div>
      <Tags
        bind:this={tags}
        {item}
        {filter}
        {editing}
        addable={selected ||
          (marked && (cursor || pointed)) ||
          (pointed && width.wide && !marking && surface !== "item")}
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

  {#if records.refused !== ""}
    <div role="status" class="mt-2 text-danger">{records.refused}</div>
  {/if}
{/snippet}

{#snippet shelf(id: ByHand, icon: "check" | "trash", label: string)}
  {@const refused = refusalFor(id, item, offline)}
  <button
    type="button"
    disabled={refused !== undefined}
    title={refused}
    onclick={() => byHand(id)}
    class="flex w-[88px] flex-none flex-col items-center justify-center gap-1 text-small disabled:opacity-50 {id ===
    DISCARD
      ? 'bg-danger text-paper'
      : 'bg-off text-ink'}"
  >
    <Icon name={icon} />
    {label}
  </button>
{/snippet}

<!-- One element on the register's own tracks, so the row has a height of its
     own and the columns stay in register with every other row: the outer box
     is what moves, the inner what its height follows. -->
<div
  class="relative col-span-full grid grid-cols-subgrid"
  in:slide={{ fade: true, still: motion?.still ?? true }}
  out:leave={{ still: motion?.still ?? true }}
  {@attach following}
>
  {#if uncovers < 0}
    <!-- What a swipe left uncovers: the route it opens, in ink once it would. -->
    <div
      aria-hidden="true"
      data-uncovered="route"
      class="absolute inset-y-0 right-0 flex items-center justify-end overflow-hidden transition-[background-color,color] duration-(--duration-short) ease-fade {uncovers <=
      -ENOUGH
        ? 'bg-ink text-paper'
        : 'bg-off text-ink'}"
      style:width="{-uncovers}px"
    >
      <span
        class="flex w-[88px] flex-none flex-col items-center justify-center gap-1 text-small"
      >
        <Icon name="route" />
        Route
      </span>
    </div>
  {:else if uncovers > 0}
    <div
      data-uncovered="by-hand"
      inert={!shelved}
      class="absolute inset-y-0 left-0 flex overflow-hidden"
      style:width="{uncovers}px"
    >
      {@render shelf(MANUAL, "check", "Manual")}
      {@render shelf(DISCARD, "trash", "Discard")}
    </div>
  {/if}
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
    onpointermove={swipeAlong}
    onpointerup={swipeEnd}
    onpointercancel={() => {
      swipe = undefined;
      letGo();
    }}
    onclickcapture={(event) => {
      if (!shelved && !swallowing) return;
      // A tap while a row stands open puts it back, and opens nothing.
      event.stopPropagation();
      event.preventDefault();
      swallowing = false;
      swiped.shut();
    }}
    style:translate={offset === 0 ? undefined : `${String(offset)}px 0`}
    style:--glide={glideFor === undefined ? undefined : `${String(glideFor)}ms`}
    class="relative col-span-full grid min-h-row scroll-mt-held grid-cols-subgrid self-start border-b border-rule {swipes
      ? 'touch-pan-y'
      : ''} {swipe !== undefined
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
        : (pointed && width.wide && onprocess !== undefined) || isLastOpened
          ? 'bg-hover'
          : swipes
            ? 'bg-paper'
            : ''}"
  >
    <Rail {selected} {marked} {cursor} onpick={pick} onreach={doubleTap}>
      <Stamp
        at={item.createdAt}
        dated={false}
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
      {:else if pointed && width.wide && surface !== "item" && onselect !== undefined}
        <button
          type="button"
          title="Select (space)"
          aria-label="Select"
          class="mt-2 block"
          onclick={(event) => {
            event.stopPropagation();
            onselect?.({ toggle: true, range: false });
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
      {#if pointed && width.wide && !marking && editing === undefined}
        <span transition:fade class="flex justify-end">
          {@render copyBox()}
        </span>
      {/if}
    {/snippet}

    {#snippet routeBeside()}
      {#if pointed && width.wide && !marking && reach !== undefined && surface === "queue"}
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
          <Box icon="route" title="Route (p)" onclick={reach}>Route</Box>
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

    {#if pending}
      <!-- The waiting dot, in the row's corner. -->
      <span class="absolute top-5 right-gutter leading-none">
        <Pending since={undrainedSince(item.id)} inline />
      </span>
    {/if}

    {#if selected && foot && editing !== undefined}
      <div data-foot class="col-span-full row-start-2" transition:fade>
        <EditBar {item} {editing} />
      </div>
    {/if}
  </div>
</div>
