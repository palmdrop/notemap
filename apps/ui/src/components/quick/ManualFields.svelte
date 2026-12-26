<script lang="ts">
  import { onMount, tick } from "svelte";
  import type { ManualMark, ManualPlace } from "@notemap/client";

  import Icon from "$components/primitives/icon/Icon.svelte";
  import Walked from "$components/primitives/composer/Walked.svelte";
  import { client } from "$lib/client/client";
  import { caretFollows } from "$lib/input/caret";
  import { kindIcon } from "$lib/destinations/looks";
  import { markPlace } from "$lib/routing/routing";
  import {
    markOf,
    placeOf,
    placeRows,
    type PlaceRow,
  } from "$lib/routing/manual";

  /**
   * Where an item went, then a note. `⏎` or `⇥` takes the marked suggestion,
   * or the words typed, and moves to the note; on an empty line either one
   * takes by hand. `⏎` in the note marks it, and `Ctrl+⏎` marks it from
   * either line.
   */
  let {
    id,
    initial = {},
    busy = false,
    onmark,
  }: {
    id: string;
    /** What the mark says already, where it is being amended. */
    initial?: ManualMark;
    busy?: boolean;
    onmark: (mark: ManualMark) => void;
  } = $props();

  const destinations = client.destinations.all;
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

  onMount(() => {
    note = initial.note ?? "";
    if (initial.place !== undefined) taken = { place: initial.place };
    // After the sheet around it has opened, which focuses itself.
    void tick().then(() => {
      if (!caretFollows()) return;
      (taken === undefined ? line : noting)?.focus({ preventScroll: true });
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
    taken = { ...(row === undefined ? {} : { place: placeOf(row) }) };
    void tick().then(() => noting?.focus({ preventScroll: true }));
  }

  function marked(): PlaceRow | undefined {
    return at === undefined ? undefined : rows[at];
  }

  function change(): void {
    taken = undefined;
    void tick().then(() => line?.focus({ preventScroll: true }));
  }

  function mark(place: ManualPlace | undefined): void {
    if (busy) return;
    // Plain, so the outbox can copy it.
    onmark($state.snapshot(markOf(place, note)));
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
    if (row !== undefined) walked = keyOf(row);
  }

  function onlinekey(event: KeyboardEvent): void {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      mark(placeOf(marked()));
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
    if (event.key !== "Enter") return;
    event.preventDefault();
    mark(taken?.place ?? placeOf(marked()));
  }

  /** What the line says once taken. */
  const said = $derived(
    taken === undefined
      ? undefined
      : (markPlace(taken.place, nameOf) ?? "by hand"),
  );

  /** Marks it as the fields stand, for a button outside them. */
  export function submit(): void {
    mark(taken === undefined ? placeOf(marked()) : taken.place);
  }

  const iconOf = (row: PlaceRow) =>
    row.kind === "destination"
      ? kindIcon($destinations.find((one) => one.id === row.id)?.kind)
      : "check";
</script>

<div class="flex flex-col gap-3 px-gutter py-3">
  <label for="{id}-where" class="text-small text-muted">Where it went</label>
  {#if taken === undefined}
    <input
      bind:this={line}
      bind:value={draft}
      id="{id}-where"
      onkeydown={onlinekey}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      placeholder="A destination, your own words, or nothing for by hand"
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={rows.length > 0}
      aria-controls="{id}-places"
      aria-activedescendant={active}
      class="min-h-11 w-full rounded-control border border-rule bg-tag px-3 caret-ink outline-none placeholder:text-muted focus:border-ink"
    />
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
  <input
    bind:this={noting}
    bind:value={note}
    id="{id}-note"
    onkeydown={onnotekey}
    autocomplete="off"
    placeholder="Optional"
    class="min-h-11 w-full rounded-control border border-rule bg-tag px-3 caret-ink outline-none placeholder:text-muted focus:border-ink"
  />
</div>

{#if taken === undefined && rows.length > 0}
  <div
    id="{id}-places"
    role="listbox"
    aria-label="Places to say"
    class="divide-y divide-rule border-t border-rule"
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
{/if}
