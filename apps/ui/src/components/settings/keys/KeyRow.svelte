<script lang="ts">
  import Box from "$components/primitives/blocks/Box.svelte";
  import Working from "$components/primitives/marks/Working.svelte";
  import { chordFor, chosenUnder, othersOn } from "$lib/command/binding.svelte";
  import { CATALOGUE, nameOf, type CommandId } from "$lib/command/catalogue";
  import { spoken, types } from "$lib/command/keys";
  import { mayBeTaken } from "$lib/command/pressed";

  import { belongingTo, type Doing } from "./doing";

  /**
   * One command and its key. Pressed, it waits for another key; where that one
   * is taken it asks, on the row, before anything is changed.
   */
  let {
    id,
    doing,
    held,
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
    working: boolean;
    /** Why the last change to its key was not made. */
    failure: string | undefined;
    onwait: () => void;
    onleave: () => void;
    onanswer: (answer: "take" | "share" | "cancel") => void;
    onclear: () => void;
    onreset: () => void;
  } = $props();

  const { name, chord: byDefault, fixed } = $derived(CATALOGUE[id]);
  const chord = $derived(chordFor(id));
  const chosen = $derived(chosenUnder(id).length > 0);

  const remarks = $derived.by((): readonly string[] => {
    if (doing?.kind === "waiting") {
      return [...(doing.why === undefined ? [] : [doing.why]), "Esc cancels."];
    }
    if (fixed) return ["This key cannot be changed."];
    if (chord === undefined) return [];
    const others = othersOn(chord, id);
    return [
      ...(others.length === 0
        ? []
        : [
            `Also ${belongingTo(others)}: the nearer one answers where both can be reached.`,
          ]),
      ...(types(chord) && byDefault !== undefined && !types(byDefault)
        ? ["Does not work while you are typing."]
        : []),
      ...(chosen && mayBeTaken(chord)
        ? ["A browser may keep this key for itself."]
        : []),
    ];
  });

  /** Opens with the focus on leaving things as they are. */
  function asked(question: HTMLElement): void {
    question.querySelector<HTMLElement>("button:last-of-type")?.focus();
  }
</script>

{#snippet key()}
  <span class="flex-none text-muted tabular-nums">
    {#if doing?.kind === "waiting"}
      press a key
    {:else}
      <Working {working} size="size-4"
        >{chord === undefined ? "no key" : spoken(chord)}</Working
      >
    {/if}
  </span>
{/snippet}

<li data-command={id} class="border-b border-rule px-gutter py-1">
  <div class="flex items-center gap-2">
    {#if fixed}
      <span class="flex min-h-11 flex-1 items-center gap-3 wide:min-h-9">
        <span class="min-w-0 flex-1">{name}</span>
        {@render key()}
      </span>
    {:else}
      <button
        type="button"
        data-key
        aria-disabled={held || undefined}
        aria-describedby={remarks.length > 0 ? `key-about-${id}` : undefined}
        onclick={(event) => {
          if (doing?.kind === "waiting") {
            onleave();
            return;
          }
          if (held) return;
          // Safari gives a pressed button no focus, and leaving the row is losing it.
          event.currentTarget.focus();
          onwait();
        }}
        onblur={() => {
          if (doing?.kind === "waiting") onleave();
        }}
        class="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left wide:min-h-9 {doing?.kind ===
        'waiting'
          ? 'bg-picked'
          : held
            ? ''
            : 'hover:bg-hover'}"
      >
        <span class="min-w-0 flex-1">{name}</span>
        {@render key()}
      </button>
      {#if doing === undefined && chord !== undefined}
        <Box disabled={held} onclick={onclear}
          >Clear<span class="sr-only">&nbsp;the key of {nameOf(id)}</span></Box
        >
      {/if}
      {#if doing === undefined && chosen}
        <Box disabled={held} onclick={onreset}
          >Reset<span class="sr-only">&nbsp;the key of {nameOf(id)}</span></Box
        >
      {/if}
    {/if}
  </div>

  {#if remarks.length > 0}
    <p id="key-about-{id}" class="m-0 pb-1 text-small text-muted">
      {remarks.join(" ")}
    </p>
  {/if}

  {#if failure !== undefined}
    <p role="status" class="m-0 pb-1 text-small text-danger">{failure}</p>
  {/if}

  {#if doing?.kind === "asking"}
    {@const question = `${spoken(doing.chord)} is ${belongingTo(doing.others)}.`}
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
      class="flex flex-wrap items-center gap-2 pb-2"
    >
      <span class="text-small">{question}</span>
      <Box disabled={held} onclick={() => onanswer("take")}>Take it</Box>
      <Box disabled={held} onclick={() => onanswer("share")}
        >{doing.others.length === 1 ? "Use for both" : "Use for all"}</Box
      >
      <Box onclick={() => onanswer("cancel")}>Cancel</Box>
    </div>
  {/if}
</li>
