<script lang="ts">
  import Box from "$components/primitives/blocks/Box.svelte";
  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import Working from "$components/primitives/marks/Working.svelte";
  import { chordFor, chosenUnder, othersOn } from "$lib/command/binding.svelte";
  import {
    CATALOGUE,
    nameOf,
    saidUnder,
    type CommandId,
  } from "$lib/command/catalogue";
  import { spoken, types } from "$lib/command/keys";
  import { mayBeTaken } from "$lib/command/pressed";

  import { namesOf, type Doing } from "./doing";

  /**
   * One command and its key, drawn as a chip. Pressed, anywhere on the row, the
   * chip waits for another key; where that one is taken the row asks, before
   * anything is changed.
   */
  let {
    id,
    doing,
    held,
    away,
    working,
    failure,
    onwait,
    onleave,
    onanswer,
    onclear,
    onreset,
  }: {
    id: CommandId;
    /** What this row is in the middle of, if anything. */
    doing: Doing | undefined;
    /** Whether no key can be changed now. */
    held: boolean;
    /** Whether that is for longer than a change takes, and worth drawing. */
    away: boolean;
    working: boolean;
    /** Why the last change to its key was not made. */
    failure: string | undefined;
    onwait: () => void;
    onleave: () => void;
    onanswer: (answer: "take" | "share" | "cancel") => void;
    onclear: () => void;
    onreset: () => void;
  } = $props();

  const { name, group, chord: byDefault, fixed } = $derived(CATALOGUE[id]);
  const chord = $derived(chordFor(id));
  const chosen = $derived(chosenUnder(id).length > 0);

  const waiting = $derived(doing?.kind === "waiting");

  const remarks = $derived.by((): readonly string[] => {
    if (doing?.kind === "waiting") {
      return doing.why === undefined ? [] : [doing.why];
    }
    if (failure !== undefined) return [failure];
    if (fixed) return ["Cannot be changed"];
    if (chord === undefined) return [];
    const others = othersOn(chord, id);
    return [
      ...(others.length === 0 ? [] : [`Also used by ${namesOf(others)}`]),
      ...(types(chord) && byDefault !== undefined && !types(byDefault)
        ? ["Not while typing"]
        : []),
      ...(chosen && mayBeTaken(chord) ? ["The browser may keep it"] : []),
    ];
  });

  const CHIP =
    "inline-flex min-h-8 min-w-8 flex-none items-center justify-center rounded-control border px-2.5 whitespace-nowrap tabular-nums";

  /** Opens with the focus on leaving things as they are. */
  function asked(question: HTMLElement): void {
    question.querySelector<HTMLElement>("button:last-of-type")?.focus();
  }
</script>

{#snippet key()}
  {#if waiting}
    Press a key…
  {:else}
    <Working {working} size="size-4"
      >{chord === undefined ? "Not bound" : spoken(chord)}</Working
    >
  {/if}
{/snippet}

{#snippet quiet(icon: IconName, word: string, onclick: () => void)}
  <button
    type="button"
    title="{word} the shortcut"
    aria-label="{word} the shortcut of {nameOf(id)}"
    disabled={held}
    {onclick}
    class="relative z-1 grid size-11 flex-none place-items-center rounded-control text-muted group-focus-within/key:opacity-100 group-hover/key:opacity-100 hover:text-ink wide:size-8 [@media(hover:hover)]:opacity-0"
  >
    <Icon name={icon} class="size-4" />
  </button>
{/snippet}

<li data-command={id} class="border-b border-rule">
  <div
    class="group/key relative flex min-h-bar items-center gap-2 px-gutter py-1.5 {waiting
      ? 'bg-picked'
      : fixed || away
        ? ''
        : 'hover:bg-hover'}"
  >
    <div
      class="flex min-w-0 flex-1 flex-col wide:flex-row wide:items-center wide:gap-3"
    >
      <span id="key-name-{id}" class="min-w-0 wide:flex-1"
        >{saidUnder(group, name)}</span
      >
      {#if remarks.length > 0}
        <span
          id="key-about-{id}"
          class="min-w-0 text-small wrap-anywhere wide:text-right {failure !==
            undefined && !waiting
            ? 'text-danger'
            : 'text-muted'}">{remarks.join(" · ")}</span
        >
      {/if}
    </div>
    {#if !fixed && doing === undefined}
      {#if chosen}{@render quiet("undo", "Reset", onreset)}{/if}
      {#if chord !== undefined}{@render quiet("close", "Clear", onclear)}{/if}
    {/if}
    {#if fixed}
      <span class="{CHIP} border-rule text-muted">{@render key()}</span>
    {:else}
      <!-- Its hit area is the row, so the tint says what a press does. -->
      <button
        id="key-of-{id}"
        type="button"
        data-key
        aria-labelledby="key-name-{id} key-of-{id}"
        aria-disabled={held || undefined}
        aria-describedby={remarks.length > 0 ? `key-about-${id}` : undefined}
        onclick={(event) => {
          if (waiting) {
            onleave();
            return;
          }
          if (held) return;
          // Safari gives a pressed button no focus, and leaving the row is losing it.
          event.currentTarget.focus();
          onwait();
        }}
        onblur={() => {
          if (waiting) onleave();
        }}
        class="{CHIP} after:absolute after:inset-0 {waiting
          ? 'border-dashed border-ink bg-paper text-ink'
          : chord === undefined
            ? 'border-rule text-muted'
            : 'border-edge bg-paper text-ink'} {away ? 'opacity-60' : ''}"
      >
        {@render key()}
      </button>
    {/if}
  </div>

  {#if doing?.kind === "asking"}
    {@const question = `${spoken(doing.chord)} is used by ${namesOf(doing.others)}.`}
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <div
      role="group"
      aria-label={question}
      {@attach asked}
      onkeydown={(event) => {
        // The question holds the press, as a dialog does.
        event.stopPropagation();
        if (event.key !== "Escape") return;
        event.preventDefault();
        onanswer("cancel");
      }}
      class="flex flex-wrap items-center gap-2 px-gutter py-2"
    >
      <span class="w-full text-small wide:w-auto">{question}</span>
      <Box disabled={held} onclick={() => onanswer("take")}>Take it</Box>
      <Box disabled={held} onclick={() => onanswer("share")}
        >{doing.others.length === 1 ? "Use for both" : "Use for all"}</Box
      >
      <Box onclick={() => onanswer("cancel")}>Cancel</Box>
    </div>
  {/if}
</li>
