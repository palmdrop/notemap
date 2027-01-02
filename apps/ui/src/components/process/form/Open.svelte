<script lang="ts">
  import { untrack } from "svelte";

  import Icon from "$components/primitives/icon/Icon.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import Lead from "$components/primitives/text/Lead.svelte";

  import type { Question } from "./questions.svelte";
  import { WHERE, type Offer, type Walk } from "./walk.svelte";

  /**
   * A question open: one box holding its line, or what it asks where it is a
   * choice, and what it offers. In the line the keys type, and with the line
   * left they are the walk's.
   */
  let {
    question,
    walk,
    offer,
  }: { question: Question; walk: Walk; offer: Offer } = $props();

  const id = $props.id();

  $effect.pre(() => {
    const now = offer;
    untrack(() => walk.offered(now));
  });

  const typed = $derived(question.asks === "line");
  const at = $derived(
    offer.rows.findIndex((row) => row.key === walk.marked?.key),
  );

  let line = $state<HTMLInputElement | undefined>(undefined);
  let under = $state<HTMLElement | undefined>(undefined);

  /** The greyed end is drawn behind the line, and scrolls as it does. */
  function follow(): void {
    if (under !== undefined && line !== undefined) {
      under.scrollLeft = line.scrollLeft;
    }
  }

  function atEnd(input: HTMLInputElement): boolean {
    return (
      input.selectionStart === input.value.length &&
      input.selectionEnd === input.value.length
    );
  }

  function onkeydown(
    event: KeyboardEvent & { currentTarget: HTMLInputElement },
  ): void {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const input = event.currentTarget;
    const emptied = walk.typed === "";
    if (event.key === "ArrowDown") walk.move(1);
    else if (event.key === "ArrowUp") walk.move(-1);
    else if (event.key === "Escape") walk.toKeys();
    else if (event.key === "Enter") walk.take();
    else if (event.key === "Tab" && event.shiftKey && question.id !== WHERE) {
      walk.back();
    } else if (
      event.key === "Tab" &&
      !event.shiftKey &&
      walk.marked !== undefined
    ) {
      // Held, it takes no answer of the next question.
      if (!event.repeat) walk.take();
    } else if (event.key === "Backspace" && emptied) {
      // Held to clear the line, it stops there.
      if (!event.repeat) walk.back();
    } else if (
      event.key === "Backspace" &&
      walk.typed.endsWith("/") &&
      offer.up !== undefined &&
      atEnd(input)
    ) {
      offer.up();
    } else if (
      event.key === "ArrowRight" &&
      offer.ghost !== undefined &&
      atEnd(input)
    ) {
      walk.type(`${walk.typed}${offer.ghost}`);
    } else return;
    event.preventDefault();
  }
</script>

<div
  data-stop={question.id}
  data-open
  role="group"
  aria-label={question.label}
  tabindex="-1"
  class="my-1.5 overflow-hidden border border-ink outline-none"
>
  <div
    class="grid min-h-11 grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-2 border-b border-tag-line bg-tag pl-3"
  >
    <span class="text-small">{question.label}</span>
    {#if typed}
      <div class="relative">
        <div
          bind:this={under}
          aria-hidden="true"
          class="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre"
        >
          <span class="invisible">{walk.typed}</span
          >{#if offer.ghost !== undefined}<span data-ghost class="text-muted"
              >{offer.ghost}</span
            >{/if}
        </div>
        <input
          bind:this={line}
          value={walk.typed}
          oninput={(event) => {
            walk.type(event.currentTarget.value);
            follow();
          }}
          onscroll={follow}
          {onkeydown}
          spellcheck="false"
          autocapitalize="off"
          autocomplete="off"
          role="combobox"
          aria-label={question.label}
          aria-autocomplete="list"
          aria-expanded={offer.rows.length > 0}
          aria-controls="{id}-rows"
          aria-activedescendant={at === -1 ? undefined : `${id}-${String(at)}`}
          placeholder={question.hint}
          class="relative w-full bg-transparent caret-ink outline-none placeholder:text-muted"
        />
      </div>
      {#if walk.typed === ""}
        <span class="grid size-11 place-items-center text-muted">
          <Icon name="search" class="size-4" />
        </span>
      {:else}
        <button
          type="button"
          tabindex="-1"
          onmousedown={(event) => event.preventDefault()}
          onclick={() => {
            walk.type("");
            walk.toLine();
          }}
          class="grid size-11 place-items-center text-muted hover:text-ink"
        >
          <Icon name="close" label="Clear {question.label}" class="size-4" />
        </button>
      {/if}
    {:else}
      <span id="{id}-hint" class="text-muted">{question.hint}</span>
    {/if}
  </div>

  <div class="max-h-62 overflow-y-auto overscroll-contain p-1">
    {#if offer.refusal !== undefined}
      <p class="m-0 px-2 py-1.5" title={offer.refusal.why}>
        <Lead lead={offer.refusal.lead} rest={offer.refusal.rest} />
      </p>
    {/if}
    <div id="{id}-rows" role="listbox" aria-label={question.label}>
      {#each offer.rows as row, index (row.key)}
        {#if row.group !== undefined && row.group !== offer.rows[index - 1]?.group}
          <div
            role="presentation"
            class="px-2 pt-2 pb-0.5 text-small text-muted"
          >
            {row.group}
          </div>
        {/if}
        {@const on = index === at}
        {@const passed = row.refusal !== undefined && row.again !== true}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <div
          id="{id}-{index}"
          role="option"
          tabindex="-1"
          data-key={row.key}
          data-walk={on ? "on" : undefined}
          aria-selected={on}
          aria-checked={row.on}
          aria-disabled={passed ? "true" : undefined}
          onmousedown={(event) => event.preventDefault()}
          onclick={() => walk.press(row)}
          class="flex min-h-9 cursor-default items-center gap-2 px-2 py-0.5 outline-none {on
            ? 'bg-off'
            : passed
              ? 'text-muted'
              : 'hover:bg-hover'}"
        >
          {#if row.icon === "#"}
            <span
              aria-hidden="true"
              class="w-5 flex-none text-center text-muted">#</span
            >
          {:else if row.icon !== undefined}
            <Icon name={row.icon} class="size-5" />
          {/if}
          <span
            class="max-w-[70%] flex-none wrap-anywhere {on
              ? 'font-semibold'
              : ''}">{row.label}</span
          >
          <small
            title={row.refusal}
            class="min-w-0 flex-1 truncate text-right text-small text-muted"
            >{row.refusal ?? row.said ?? ""}</small
          >
          {#if row.again === true}
            <span class="flex flex-none items-center gap-1 text-small">
              <Icon name="refresh" class="size-4" />Check again
            </span>
          {/if}
          {#if row.into !== undefined}
            <Icon name="chevron" class="size-4" />
          {:else if row.on === true && question.asks === "line"}
            <Icon name="check" label="held now" class="size-4" />
          {/if}
        </div>
      {/each}
    </div>
    {#if offer.asking !== undefined}
      <p class="m-0 px-2 py-1.5"><Asking subject={offer.asking} /></p>
    {:else if offer.rows.length === 0 && offer.refusal === undefined}
      <p role="status" class="m-0 px-2 py-1.5 text-muted">
        {walk.typed === "" ? "Nothing here." : "Nothing matches."}
      </p>
    {/if}
    {#if offer.truncated === true}
      <p class="m-0 px-2 py-1.5 text-muted">more than this shows</p>
    {/if}
  </div>
</div>
