<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { ManualMark, ManualPlace } from "@notemap/client";

  import Hanging from "$components/primitives/controls/Hanging.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Walked from "$components/primitives/composer/Walked.svelte";
  import { client } from "$lib/client/client";
  import { reachable } from "$lib/client/reachable.svelte";
  import { caretFollows } from "$lib/input/caret";
  import { lookOf } from "$lib/destinations/looks";
  import { grown, widen } from "$lib/motion/motion";
  import { markPlace } from "$lib/routing/routing";
  import {
    markOf,
    placeOf,
    placeRows,
    type PlaceRow,
  } from "$lib/routing/manual";

  /**
   * Where an item went, then a note. `⏎` or `⇥` takes the marked row of the
   * offer, or the words typed, and moves to the note; on an empty line either
   * one takes by hand. `⏎` in the note marks it, and `Ctrl+⏎` marks it from
   * either line. What could not be marked is said beside the fields, which
   * stay as they were typed.
   *
   * In place, the fields are one line where the mark's record line will
   * stand, the offer hung under the place, and the place once taken reads as
   * that line will. `esc`, or the caret leaving both fields, closes them and
   * marks nothing.
   */
  let {
    id,
    initial = {},
    inPlace = false,
    direct = true,
    disabled = false,
    busy = $bindable(false),
    onmark,
    onclose,
  }: {
    id: string;
    /** What the mark says already, where it is being amended. */
    initial?: ManualMark;
    inPlace?: boolean;
    /**
     * Sent to the pool at once rather than through the outbox: nothing is
     * marked while the pool is out of reach, and the fields say so.
     */
    direct?: boolean;
    /** Nothing can be marked from these fields. */
    disabled?: boolean;
    /** While a mark is being sent. */
    busy?: boolean;
    /** Sends the mark. Answers why it could not be marked, or nothing. */
    onmark: (mark: ManualMark) => Promise<string | undefined>;
    /** In place, closed without marking. */
    onclose?: () => void;
  } = $props();

  const pool = reachable();
  let refused = $state("");
  let fields = $state<HTMLElement | null>(null);
  /** In place, whatever holds the fields has finished growing to hold them. */
  let grew = $state(false);

  const destinations = client.destinations.all;
  const kinds = client.destinations.allKinds;
  const nameOf = $derived(
    (destination: string) =>
      $destinations.find((one) => one.id === destination)?.name ??
      "a destination",
  );

  let words = $state<readonly string[]>([]);
  onMount(() => {
    void client.routing
      .markWords()
      .then((answer) => (words = answer.places.map((one) => one.value)))
      .catch(() => undefined);
  });

  /** Undefined until a place is taken: by hand is taken too, as no place. */
  let taken = $state<{ readonly place?: ManualPlace } | undefined>(undefined);
  let draft = $state("");
  let note = $state("");
  /** The row walked to, by what it is: rows arriving late move it, never off it. */
  let walked = $state<string | undefined>(undefined);
  let line = $state<HTMLInputElement | null>(null);
  let noting = $state<HTMLInputElement | null>(null);
  /** In place, the room the place line stands in. */
  let room = $state<HTMLElement | null>(null);

  /** Swaps the place line's shape, the note sliding along as its room changes width. */
  async function reshape(
    to: { readonly place?: ManualPlace } | undefined,
  ): Promise<void> {
    const from = room?.offsetWidth;
    taken = to;
    await tick();
    if (room !== null && from !== undefined) widen(room, from);
  }

  onMount(() => {
    note = initial.note ?? "";
    if (initial.place !== undefined) taken = { place: initial.place };
    // After the sheet around it has opened, which focuses itself.
    void tick().then(() => {
      if (!inPlace && !caretFollows()) return;
      (taken === undefined ? line : noting)?.focus({ preventScroll: true });
    });
    if (!inPlace || fields === null) return;
    // The row grows to hold the fields first, and the offer hangs once it has.
    const opened = fields;
    void grown(opened).then(() => {
      grew = true;
      // In place nothing scrolls them in, and they open under all there is to read.
      opened.scrollIntoView({ block: "nearest" });
    });
  });

  const rows = $derived(placeRows($destinations, words, draft));

  const keyOf = (row: PlaceRow): string =>
    row.kind === "destination" ? `d:${row.id}` : `w:${row.label}`;

  $effect(() => {
    void draft;
    walked = undefined;
  });

  // A line with nothing typed marks nothing, so a reflex ⏎ is by hand.
  const at = $derived.by(() => {
    const found =
      walked === undefined
        ? -1
        : rows.findIndex((row) => keyOf(row) === walked);
    if (found !== -1) return found;
    return draft.trim() === "" ? undefined : 0;
  });

  const active = $derived(
    at !== undefined && rows[at] !== undefined
      ? `${id}-place-${at}`
      : undefined,
  );

  function take(row: PlaceRow | undefined): void {
    void reshape({
      ...(row === undefined ? {} : { place: placeOf(row) }),
    }).then(() => noting?.focus({ preventScroll: true }));
  }

  function marked(): PlaceRow | undefined {
    return at === undefined ? undefined : rows[at];
  }

  function change(): void {
    void reshape(undefined).then(() => line?.focus({ preventScroll: true }));
  }

  async function mark(place: ManualPlace | undefined): Promise<void> {
    if (busy || disabled || (direct && !pool.yes)) return;
    busy = true;
    refused = "";
    // Plain, so the outbox can copy it.
    const failed = await onmark($state.snapshot(markOf(place, note)));
    busy = false;
    refused = failed ?? "";
  }

  function walk(step: 1 | -1): void {
    if (rows.length === 0) return;
    const next =
      at === undefined
        ? step === 1
          ? 0
          : rows.length - 1
        : (at + step + rows.length) % rows.length;
    const row = rows[next];
    if (row === undefined) return;
    walked = keyOf(row);
    void tick().then(() =>
      document
        .getElementById(`${id}-place-${String(next)}`)
        ?.scrollIntoView({ block: "nearest" }),
    );
  }

  function onescape(event: KeyboardEvent): boolean {
    if (!inPlace || event.key !== "Escape") return false;
    // Closing is what the key did here, so the row holding the fields keeps
    // its selection on the one press.
    event.stopPropagation();
    event.preventDefault();
    onclose?.();
    return true;
  }

  /**
   * In place, the caret gone from both fields closes them. A dialog opened over
   * the page gives it back as it closes.
   */
  function onfocusout(event: FocusEvent): void {
    if (!inPlace) return;
    const to = event.relatedTarget;
    if (to instanceof Node && fields?.contains(to)) return;
    if (to instanceof Element && to.closest("dialog") !== null) return;
    // A field swapped for its other shape drops the caret before the other
    // takes it.
    setTimeout(() => {
      if (fields !== null && !fields.contains(document.activeElement)) {
        onclose?.();
      }
    });
  }

  function onlinekey(event: KeyboardEvent): void {
    if (onescape(event)) return;
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void mark(placeOf(marked()));
      return;
    }
    if ((event.key === "Tab" && !event.shiftKey) || event.key === "Enter") {
      event.preventDefault();
      take(marked());
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      walk(event.key === "ArrowDown" ? 1 : -1);
    }
  }

  function onnotekey(event: KeyboardEvent): void {
    if (onescape(event)) return;
    if (event.key !== "Enter") return;
    event.preventDefault();
    void mark(taken?.place ?? placeOf(marked()));
  }

  /** What the line says once taken: in place, what its record line will say. */
  const said = $derived(
    taken === undefined
      ? undefined
      : (markPlace(taken.place, nameOf) ?? (inPlace ? "Manual" : "by hand")),
  );

  /** Marks it as the fields stand, for a button outside them. */
  export function submit(): void {
    void mark(taken === undefined ? placeOf(marked()) : taken.place);
  }

  const iconOf = (row: PlaceRow) =>
    row.kind === "destination"
      ? lookOf($kinds, $destinations.find((one) => one.id === row.id)?.kind)
          .icon
      : "check";

  /** Names the place line's room for the offer to hang from, one per row on the page. */
  const anchor = $derived(`--place-${id.replace(/[^\w-]/g, "")}`);
</script>

{#snippet status(classes: string)}
  {#if refused !== ""}
    <p role="status" class="{classes} text-danger">{refused}</p>
  {:else if direct && !pool.yes}
    <p role="status" class="{classes} text-muted">
      The pool is out of reach, so nothing can be marked from here until it
      answers.
    </p>
  {/if}
{/snippet}

{#snippet placeLine(classes: string, placeholder: string)}
  <input
    bind:this={line}
    bind:value={draft}
    id="{id}-where"
    onkeydown={onlinekey}
    spellcheck="false"
    autocapitalize="off"
    autocomplete="off"
    {placeholder}
    role="combobox"
    aria-autocomplete="list"
    aria-expanded={rows.length > 0}
    aria-controls="{id}-places"
    aria-activedescendant={active}
    class={classes}
  />
{/snippet}

{#snippet noteLine(classes: string, placeholder: string)}
  <input
    bind:this={noting}
    bind:value={note}
    id="{id}-note"
    onkeydown={onnotekey}
    autocomplete="off"
    {placeholder}
    class={classes}
  />
{/snippet}

{#snippet places(classes: string)}
  <div
    id="{id}-places"
    role="listbox"
    aria-label="Places to say"
    class="divide-y divide-rule {classes}"
  >
    {#each rows as row, index (keyOf(row))}
      {@const on = at === index}
      <Walked
        id={on ? `${id}-place-${index}` : undefined}
        {on}
        onhover={() => (walked = keyOf(row))}
        ontake={() => take(row)}
      >
        <span
          class="flex min-h-target items-center gap-3 px-gutter {on
            ? 'bg-off'
            : ''}"
        >
          <Icon name={iconOf(row)} class="size-5 flex-none" />
          <span class="min-w-0 flex-1 truncate"
            >{row.kind === "words" && row.fresh === true
              ? `+ ${row.label}`
              : row.label}</span
          >
          {#if row.kind === "words"}
            <span class="text-small text-muted"
              >{row.fresh === true ? "your words" : "used before"}</span
            >
          {/if}
        </span>
      </Walked>
    {/each}
  </div>
{/snippet}

{#if inPlace}
  <!-- Where the record line will stand, drawn as it will read, in the box a
       route in its window is said in. -->
  <div bind:this={fields} data-fields {onfocusout}>
    <div
      class="relative flex flex-wrap items-center gap-x-2 gap-y-1 rounded-tag border border-tag-line bg-tag px-2 py-1 text-small text-tag-ink focus-within:border-ink"
    >
      <Icon name="check" class="size-3.5 flex-none" />
      <label for="{id}-where" class="sr-only">Where it went</label>
      <span
        bind:this={room}
        class="flex-none {taken === undefined ? 'w-24' : 'max-w-full'}"
        style="anchor-name: {anchor}"
      >
        {#if taken === undefined}
          {@render placeLine(
            "w-full min-w-0 bg-transparent text-ink caret-ink outline-none placeholder:text-muted",
            "Destination",
          )}
        {:else}
          <!-- Not every browser focuses a pressed button, and the caret
               leaving for nowhere would close the fields before the click. -->
          <button
            type="button"
            onmousedown={(event) => event.preventDefault()}
            onclick={change}
            aria-label="Change where it went: {said}"
            class="block max-w-full truncate text-left text-ink">{said}</button
          >
        {/if}
      </span>
      <label for="{id}-note" class="sr-only">Note</label>
      {@render noteLine(
        "min-w-32 flex-1 bg-transparent text-ink caret-ink outline-none placeholder:text-muted",
        "Note (optional)",
      )}
      {#if grew && taken === undefined && rows.length > 0}
        <Hanging {anchor} {rows}>{@render places("text-body text-ink")}</Hanging
        >
      {/if}
    </div>
    {@render status("mt-1")}
  </div>
{:else}
  {@render status("px-gutter py-2")}
  <div class="flex flex-col gap-3 px-gutter py-3">
    <label for="{id}-where" class="text-small text-muted">Where it went</label>
    {#if taken === undefined}
      {@render placeLine(
        "min-h-11 w-full rounded-control border border-rule bg-tag px-3 caret-ink outline-none placeholder:text-muted focus:border-ink",
        "A destination, your own words, or nothing for by hand",
      )}
    {:else}
      <button
        type="button"
        onclick={change}
        aria-label="Change where it went: {said}"
        class="flex min-h-11 w-full items-center justify-between gap-3 rounded-control border border-rule bg-tag px-3 text-left"
      >
        <span class="inline-flex min-w-0 items-center gap-2"
          ><Icon name="check" class="size-4 flex-none" /><span class="truncate"
            >{said}</span
          ></span
        >
        <span class="text-small text-muted underline underline-offset-[0.2em]"
          >change</span
        >
      </button>
    {/if}

    <label for="{id}-note" class="text-small text-muted">Note</label>
    {@render noteLine(
      "min-h-11 w-full rounded-control border border-rule bg-tag px-3 caret-ink outline-none placeholder:text-muted focus:border-ink",
      "Optional",
    )}
  </div>

  {#if taken === undefined && rows.length > 0}
    {@render places("border-t border-rule")}
  {/if}
{/if}
