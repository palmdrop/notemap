<script lang="ts">
  import { untrack } from "svelte";

  import Walked from "$components/primitives/composer/Walked.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import { chordFor } from "$lib/command/catalogue";
  import { labelOf } from "$lib/command/command";
  import { chord, spoken } from "$lib/command/keys";
  import {
    findListed,
    listed,
    narrowed,
    narrowedChoices,
    type Opening,
  } from "$lib/command/listed";
  import { published } from "$lib/command/stack.svelte";
  import { take } from "$lib/command/take";
  import { heldCaret } from "$lib/input/caret";
  import { modality } from "$lib/input/modality.svelte";
  import { fade, rise } from "$lib/motion/motion";

  /**
   * Every command that can be reached here, under what it acts on, narrowed as
   * the line is typed into. One with choices lists them in the commands' place,
   * and `esc`, or backspace on an empty line, steps back out of them. It has
   * gone, and the caret is back where it was, before what is taken runs.
   */
  let { opening, onclose }: { opening: Opening; onclose: () => void } =
    $props();

  const id = $props.id();
  const opened = untrack(() => opening);

  type Row = {
    readonly key: string;
    readonly label: string;
    /** Under the label: what it is on, what tells it apart, or why it is refused. */
    readonly said: string | undefined;
    readonly refused: boolean;
    readonly chord?: string | undefined;
    readonly on?: boolean | undefined;
  };

  let typed = $state("");
  let picking = $state<string | undefined>(opened.step);
  let typedToPick = $state("");

  const groups = $derived(listed(published(), opened));

  /** The command being picked for, for as long as it can be taken. */
  const step = $derived.by(() => {
    if (picking === undefined) return undefined;
    const command = findListed(groups, picking)?.command;
    return command !== undefined && "choices" in command ? command : undefined;
  });

  $effect(() => {
    if (picking !== undefined && step === undefined) picking = undefined;
  });

  const sections = $derived.by(
    (): readonly {
      readonly key: string;
      readonly heading?: string;
      readonly rows: readonly Row[];
    }[] => {
      if (step !== undefined) {
        const rows = narrowedChoices(step.choices, typedToPick).map((one) => {
          const refusal = step.refusal ?? one.refusal;
          return {
            key: one.key,
            label: one.label,
            said: refusal ?? one.said,
            refused: refusal !== undefined,
            on: one.on,
          };
        });
        return rows.length === 0 ? [] : [{ key: "choices", rows }];
      }
      return narrowed(groups, typed).map((group) => ({
        key: group.key,
        heading: group.heading,
        rows: group.rows.map(({ key, label, about, command }) => {
          const held = chordFor(command.id);
          return {
            key,
            label: "choices" in command ? `${label}…` : label,
            said: command.refusal ?? about,
            refused: command.refusal !== undefined,
            chord: held === undefined ? undefined : spoken(held),
          };
        }),
      }));
    },
  );
  const rows = $derived(sections.flatMap((section) => section.rows));

  /**
   * Held by what it is rather than where it stands: a row that goes while the
   * box is open leaves nothing marked, not whichever row took its place.
   */
  let marked = $state<string | undefined>(untrack(() => rows[0]?.key));
  const at = $derived(rows.findIndex((row) => row.key === marked));

  let box = $state<HTMLDialogElement>();
  let line = $state<HTMLInputElement>();
  let list = $state<HTMLElement>();

  let caretBack = (): void => undefined;

  function modal(dialog: HTMLDialogElement): () => void {
    caretBack = heldCaret();
    dialog.showModal();
    line?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
    };
  }

  $effect(() => {
    // The same place in the commands and in a step's choices is another row.
    void marked;
    if (at === 0) list?.scrollTo?.({ top: 0 });
    else if (at > 0) {
      document
        .getElementById(`${id}-row-${String(at)}`)
        ?.scrollIntoView({ block: "nearest" });
    }
  });

  let closed = false;
  function close(): void {
    if (closed) return;
    closed = true;
    // Closed by hand, so the focus is back before anything else is done.
    if (box?.open === true) box.close();
    caretBack();
    onclose();
  }

  function markFirst(): void {
    marked = rows[0]?.key;
    list?.scrollTo?.({ top: 0 });
  }

  function back(): void {
    if (step === undefined) {
      close();
      return;
    }
    const from = picking;
    picking = undefined;
    typedToPick = "";
    marked = from;
  }

  function type(said: string): void {
    if (step === undefined) typed = said;
    else typedToPick = said;
    markFirst();
  }

  function walk(by: 1 | -1): void {
    if (rows.length === 0) return;
    const next =
      at === -1
        ? by === 1
          ? 0
          : rows.length - 1
        : (at + by + rows.length) % rows.length;
    marked = rows[next]?.key;
  }

  /**
   * Looked up again once the box has gone: the caret going back to its field
   * can move the selection, and what was drawn is then not what would be done.
   */
  function pick(row: Row | undefined): void {
    if (row === undefined || row.refused) return;
    const wanted = step === undefined ? row.key : picking;
    if (wanted === undefined) return;
    const command = findListed(groups, wanted)?.command;
    if (command === undefined) return;

    if (step === undefined && "choices" in command) {
      picking = wanted;
      typedToPick = "";
      markFirst();
      return;
    }

    const choosing = step !== undefined;
    close();
    const now = findListed(listed(published(), opened), wanted)?.command;
    if (now === undefined || now.refusal !== undefined) return;
    if (!choosing) {
      take(now);
      return;
    }
    if (!("choices" in now)) return;
    const choice = now.choices.find((one) => one.key === row.key);
    if (choice?.refusal === undefined) void choice?.run();
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.isComposing) return;
    const emptied = step !== undefined && typedToPick === "";
    if (chord(event) === chordFor("command-palette")) close();
    else if (event.key === "Escape") back();
    else if (event.key === "Backspace" && emptied) back();
    else if (event.key === "ArrowDown") walk(1);
    else if (event.key === "ArrowUp") walk(-1);
    else if (event.key === "Enter") pick(rows[at]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** Marks the row under a pointer that moved, and not one the list carried under it. */
  function onpointermove(event: PointerEvent): void {
    if (modality.keys || !(event.target instanceof Element)) return;
    const row = event.target.closest<HTMLElement>("[data-row]");
    if (row !== null) marked = row.dataset["row"];
  }
</script>

<dialog
  bind:this={box}
  {@attach modal}
  aria-label="Command palette"
  {onkeydown}
  oncancel={(event) => {
    event.preventDefault();
    back();
  }}
  onclose={close}
  class="fixed inset-x-0 top-[var(--visible-top,0px)] m-0 h-[var(--visible-height,100dvh)] max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-ink backdrop:bg-transparent"
>
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div in:fade class="absolute inset-0 bg-veil" onclick={close}></div>
  <section
    in:rise
    class="absolute top-[12%] left-1/2 flex max-h-[76%] w-[min(34rem,calc(100vw-2rem))] -translate-x-1/2 flex-col overflow-hidden rounded-control border border-edge bg-paper"
  >
    {#if step !== undefined}
      <!-- The caret stays in the line: `esc` and backspace are its way back. -->
      <button
        type="button"
        tabindex="-1"
        onmousedown={(event) => event.preventDefault()}
        onclick={back}
        class="flex min-h-target items-center gap-2 border-b border-rule bg-band px-gutter text-left wide:min-h-9"
      >
        <Icon name="back" label="Back to the commands" class="size-5" />
        <span id="{id}-step">{labelOf(step)}</span>
      </button>
    {/if}
    <input
      bind:this={line}
      value={step === undefined ? typed : typedToPick}
      oninput={(event) => type(event.currentTarget.value)}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      role="combobox"
      aria-label={step === undefined ? "Command" : labelOf(step)}
      aria-autocomplete="list"
      aria-expanded={rows.length > 0}
      aria-controls="{id}-rows"
      aria-activedescendant={at === -1 ? undefined : `${id}-row-${String(at)}`}
      placeholder={step === undefined ? "Type a command" : "Pick one"}
      class="min-h-bar w-full flex-none border-b border-rule bg-transparent px-gutter caret-ink outline-none placeholder:text-muted"
    />
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      bind:this={list}
      onmousedown={(event) => event.preventDefault()}
      {onpointermove}
      class="min-h-0 scroll-pt-9 overflow-y-auto overscroll-contain"
    >
      <div
        id="{id}-rows"
        role="listbox"
        aria-label={step === undefined ? "Commands" : labelOf(step)}
      >
        {#each sections as section (section.key)}
          <div
            role="group"
            aria-labelledby={section.heading === undefined
              ? `${id}-step`
              : `${id}-${section.key}`}
          >
            {#if section.heading !== undefined}
              <div
                id="{id}-{section.key}"
                class="sticky top-0 z-10 -mt-px flex min-h-9 items-center border-y border-rule bg-band px-gutter"
              >
                <span
                  class="truncate {section.key === 'subject'
                    ? ''
                    : 'font-display text-weekday lowercase'}"
                  >{section.heading}</span
                >
              </div>
            {/if}
            {#each section.rows as row (row.key)}
              {@const on = row.key === marked}
              <Walked
                id="{id}-row-{rows.indexOf(row)}"
                {on}
                disabled={row.refused}
                ontake={() => pick(row)}
              >
                <span
                  data-row={row.key}
                  class="flex min-h-target items-center gap-3 px-gutter py-1 wide:min-h-9 {on
                    ? 'bg-off'
                    : ''} {row.refused ? 'text-muted' : ''}"
                >
                  <span class="min-w-0 flex-1">
                    <span class="block wrap-anywhere">{row.label}</span>
                    {#if row.said !== undefined}
                      <small
                        class="block text-small font-normal wrap-anywhere text-muted"
                        >{row.said}</small
                      >
                    {/if}
                  </span>
                  {#if row.on === true}
                    <Icon name="check" label="on now" class="size-5" />
                  {/if}
                  {#if row.chord !== undefined}
                    <span
                      class="flex-none text-small font-normal text-muted tabular-nums"
                      >{row.chord}</span
                    >
                  {/if}
                </span>
              </Walked>
            {/each}
          </div>
        {/each}
      </div>
      <p
        role="status"
        class={rows.length === 0 ? "m-0 px-gutter py-3 text-muted" : "sr-only"}
      >
        {rows.length === 0 ? "Nothing matches." : ""}
      </p>
    </div>
  </section>
</dialog>
