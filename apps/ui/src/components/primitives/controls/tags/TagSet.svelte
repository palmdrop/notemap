<script lang="ts">
  import { tick, untrack } from "svelte";
  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import TagSet from "./TagSet.svelte";
  import type { CandidateEntry } from "@notemap/client";

  import type { Ask, Supplied } from "$lib/templates/asked";
  import { completed } from "$lib/destinations/candidate-list";
  import { holding, turnedOn, type Turn } from "$lib/input/turn";
  import { commits } from "$lib/command/keys";
  import { width } from "$lib/frame/breakpoint";
  import { keyboard } from "$lib/input/keyboard.svelte";
  import Hanging from "$components/primitives/controls/Hanging.svelte";
  import { growsWith } from "$lib/motion/growing.svelte";
  import { drawOut } from "$lib/motion/motion";
  import { steady } from "$lib/list/steady";

  import { Asking } from "./asking.svelte";
  import Carried from "./Carried.svelte";
  import Offer from "./Offer.svelte";
  import { lineOf, tagRows, valueRows, type Row } from "./offer";
  import Question from "./Question.svelte";

  /**
   * A chooser over known names with free entry. What the item carries is a row
   * of tags, each taken off by its `×` where tags can be changed. `+` opens a
   * line with the pool's offer in a panel beneath it — on a phone, a sheet of
   * its own holding the set as a field, over the keyboard and the words alike —
   * narrowed as the line is typed into: the first match is marked as soon as the
   * line is typed into, `⇥` completes what was typed as far as the offer agrees
   * and once there is nothing left to complete walks the offer, `↑↓` and the
   * pointer walk it too, and `⏎` takes the marked row. A tag taken leaves the
   * line open and emptied for the next. `⏎` on an empty line, `esc` or leaving
   * the line puts it away and takes nothing — a name half-typed is not a
   * decision.
   *
   * A trigger tag whose template asks for something does not land when it is
   * taken: the line asks for each value in turn, the panel offering what the
   * field allows, and the tag lands with them once the last is given, the line
   * ready again. `⏎` on an empty line takes the default, `esc` steps back a
   * field and then back to the tags.
   */
  let {
    names,
    offered = [],
    fires,
    held,
    fixed = false,
    waiting,
    marked,
    ask,
    askAhead,
    partly,
    field = false,
    addable = true,
    label = "Add a tag",
    onadd,
    onremove,
  }: {
    names: readonly string[];
    /** What the pool already carries, in the pool's order. Completion, never a limit. */
    offered?: readonly string[];
    /**
     * The template this tag applies, where it applies one. A tag that files the
     * item somewhere is not an ordinary one, and offering it unmarked is how
     * somebody takes one by accident.
     */
    fires?: (name: string) => string | undefined;
    /**
     * A carried tag this answers true for filed the item, and what it filed
     * still stands: it is drawn inert rather than as a control, and the way
     * off is cancelling the routing rather than pressing the tag.
     */
    held?: (name: string) => boolean;
    /** Every carried tag drawn as a word rather than a control: none can be taken off here. */
    fixed?: boolean;
    /** A tag this answers true for is not on the item yet, and is drawn grey until it is. */
    waiting?: (name: string) => boolean;
    /** A carried tag this answers true for is edged in ink: the surface is filtered by it. */
    marked?: (name: string) => boolean;
    /**
     * What taking this tag asks before it can land. Absent, at once, for a tag
     * that asks nothing, so an ordinary tag lands on the keystroke.
     */
    ask?: (name: string) => Promise<Ask | undefined> | undefined;
    /** As the line opens, so what taking a tag asks is at hand by the time one is taken. */
    askAhead?: () => void;
    /**
     * A tag on only some of what the set stands for, said as how many of how
     * many (`2/5`): drawn dashed, and pressing it puts it on the rest.
     */
    partly?: (name: string) => string | undefined;
    /**
     * The line drawn as a field over the tags, its offer in the flow beneath
     * them, both always there: for a set in a sheet, which clips what hangs
     * over it, and where a press on a tag must not move the tags under it.
     * It fills the sheet's width, out to its edges.
     */
    field?: boolean;
    /** Whether the `+` is drawn. */
    addable?: boolean;
    /** What the `+` and the line are called, where two sets share a page. */
    label?: string;
    onadd: (name: string, supplied?: Supplied) => void;
    onremove: (name: string) => void;
  } = $props();

  const id = $props.id();

  /**
   * The field's tags with the keyboard up: one row scrolled sideways. Where it
   * was scrolled to is put back when the keyboard comes up again, the row
   * having wrapped while it was down.
   */
  let row = $state<HTMLElement | null>(null);
  let along = 0;
  $effect(() => {
    if (keyboard.up && row !== null) row.scrollLeft = along;
  });

  let adding = $state(false);
  let draft = $state("");
  /** Where the walk stands, and the row that is marked. Nothing, until the line is typed into or walked. */
  let at = $state<number | undefined>(undefined);
  /** The mark was put where it is by a key or the pointer, rather than on the first match. */
  let walked = false;
  /** While `⇥` turns the line through the offer, which narrows by what was typed. */
  let turn = $state<Turn<Row> | undefined>(undefined);
  const turning = $derived(holding(turn, draft));
  const narrowing = $derived(holding(turn, draft) ? turn.typed : draft);
  let line = $state<HTMLInputElement | null>(null);
  let plus = $state<HTMLButtonElement | null>(null);

  /** On a phone the `+` opens a sheet: a line hung under a tag, with the keyboard up, has no room. */
  let sheet = $state(false);
  let inner = $state<TagSet | null | undefined>(undefined);
  $effect(() => {
    const opened = inner;
    untrack(() => opened?.add());
  });

  /** Opens the line, for a key that asks for it from outside. */
  export function add(): void {
    if (field) void caret();
    else open();
  }

  /**
   * Gives the line the caret. One that cannot take it, a dialog having come up
   * over it, would never be left and so never close: it is put away.
   */
  async function caret(): Promise<void> {
    await tick();
    line?.focus({ preventScroll: true });
    if (adding && !asking.on && document.activeElement !== line) close();
  }

  function open(): void {
    askAhead?.();
    if (width.wide) {
      adding = true;
      void caret();
    } else sheet = true;
  }

  /** Nothing typed, turned or marked. */
  function empty(): void {
    draft = "";
    turn = undefined;
    at = undefined;
    walked = false;
  }

  /** Puts the line away and takes nothing. A field only empties: its line is always there. */
  function close(): void {
    if (field) {
      ready();
      return;
    }
    adding = false;
    empty();
    asking.clear();
    keep.reset();
  }

  /** The line emptied for the next tag, the caret given back where a question took it. */
  function ready(): void {
    const asked = asking.on;
    empty();
    asking.clear();
    if (asked) void caret();
  }

  const asking = new Asking();
  const step = $derived(asking.step);

  // Drawn without a <dialog>, so back on a phone would leave the page: the
  // close request it sends puts the question away as its × does.
  $effect(() => {
    if (!asking.on || typeof CloseWatcher === "undefined") return;
    const watcher = new CloseWatcher();
    watcher.onclose = close;
    return () => watcher.destroy();
  });

  /** The order the offer opened with, kept while it stays open. */
  const keep = steady<string>((name) => name);
  const ordered = $derived(adding || field ? keep.hold(offered) : offered);

  const entries = $derived<readonly CandidateEntry[]>(
    ordered
      .filter((name) => !names.includes(name))
      .map((name) => ({ label: name, value: name })),
  );

  const rows = $derived(
    step === undefined
      ? tagRows(entries, names, narrowing, fires)
      : valueRows(asking.values, narrowing, step.closed !== undefined),
  );

  /** The offer the mark was last put on, and what it was for. */
  let offering: {
    readonly rows: readonly Row[];
    readonly typed: string;
    readonly step: typeof step;
  } = { rows: [], typed: "", step: undefined };
  $effect(() => {
    const now = { rows, typed: narrowing, step };
    untrack(() => {
      const was = offering;
      offering = now;
      // A line with nothing typed marks nothing: a reflex `⏎` after `+` must
      // not classify the item with whatever is offered first.
      const first = now.typed.trim() === "" ? undefined : 0;
      // The pool's tags read again under a walk leave it on the row it was on.
      const on =
        walked && now.typed === was.typed && now.step === was.step
          ? was.rows[at ?? -1]?.label
          : undefined;
      const still = now.rows.findIndex((row) => row.label === on);
      walked = still !== -1;
      at = walked ? still : first;
    });
  });

  function mark(index: number): void {
    at = index;
    walked = true;
  }

  /** A field's offer, which stands in the flow and changes height in it. */
  let panel = $state<HTMLElement | null>(null);
  growsWith(
    () => panel,
    () => rows,
  );

  /** Names the line's place for the offer to hang from, one per set on the page. */
  const anchor = `--tags-${id.replace(/[^\w-]/g, "")}`;

  const active = $derived(
    at !== undefined && rows[at] !== undefined ? `${id}-tag-${at}` : undefined,
  );

  /** Its `×` goes with it, so the `+` is given the focus, which would else be lost to the page. */
  function remove(name: string): void {
    onremove(name);
    if (!field) void tick().then(() => plus?.focus({ preventScroll: true }));
  }

  function take(name: string): void {
    if (name === "" || names.includes(name)) {
      ready();
      return;
    }
    const asked = ask?.(name);
    if (asked === undefined) {
      ready();
      onadd(name);
      return;
    }

    empty();
    asking.begin(name, asked, () => {
      ready();
      onadd(name);
    });
  }

  /** One field given: the next is asked, or the tag lands with them all. */
  function give(value: string | undefined): void {
    const landed = asking.give(value);
    if (landed === undefined) {
      empty();
      return;
    }
    ready();
    onadd(landed.tag, landed.supplied);
  }

  /**
   * What `⏎` gives: the row walked to, else what was typed where the field
   * takes it, else the default where the line is empty. Nothing, where there is
   * nothing to fall back on — the line stays and asks again.
   */
  function given(): void {
    if (step === undefined) return;
    const picked = at === undefined ? undefined : rows[at];
    if (picked !== undefined) {
      give(picked.value ?? picked.label);
      return;
    }
    const typed = draft.trim();
    if (typed !== "") {
      if (step.closed === undefined || step.closed.includes(typed)) give(typed);
      return;
    }
    if (step.default !== undefined) give(undefined);
  }

  function stepBack(): void {
    if (!asking.on) return;
    empty();
    if (asking.back()) void caret();
  }

  function walk(step: 1 | -1): void {
    if (rows.length === 0) return;
    const next =
      at === undefined
        ? step === 1
          ? 0
          : rows.length - 1
        : (at + step + rows.length) % rows.length;
    mark(next);
    reveal(next);
  }

  function reveal(index: number): void {
    const walked = `${id}-tag-${String(index)}`;
    void tick().then(() =>
      document.getElementById(walked)?.scrollIntoView({ block: "nearest" }),
    );
  }

  function onkeydown(event: KeyboardEvent): void {
    // Nothing to take yet; what is typed meanwhile is the first answer.
    const finding = asking.on && step === undefined;
    if (
      finding &&
      ["Tab", "ArrowDown", "ArrowUp", "Enter"].includes(event.key)
    ) {
      event.preventDefault();
      return;
    }

    if (event.key === "Tab" && !event.shiftKey) {
      // The line is what the control is for, so the key never leaves it.
      event.preventDefault();

      if (!turning) {
        const finished = completed(
          step === undefined ? entries : asking.values,
          draft,
          "label",
        );
        const whole = rows.some(
          (row) => row.label === finished || lineOf(row) === finished,
        );
        if (finished !== undefined && !whole) {
          draft = finished;
          return;
        }
      }
      const next = turnedOn(
        turn,
        draft,
        () => rows.map((row) => ({ line: lineOf(row), item: row })),
        at,
      );
      if (next === undefined) return;
      turn = next;
      draft = next.stops[next.at]?.line ?? draft;
      mark(next.at);
      reveal(next.at);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      walk(event.key === "ArrowDown" ? 1 : -1);
      return;
    }

    if (event.key === "Enter") {
      // Nothing to take: the press is the surface's, to commit what it holds.
      const bare = !asking.on && draft.trim() === "" && at === undefined;
      if (!field && bare && commits(event)) {
        close();
        return;
      }
      event.preventDefault();
      if (step !== undefined) {
        given();
        return;
      }
      const picked = at === undefined ? undefined : rows[at];
      if (picked !== undefined) take(picked.label);
      // Typed, and nothing to take: the name is one already carried.
      else if (draft.trim() !== "") ready();
      else close();
      return;
    }

    if (event.key === "Escape") {
      // An empty field has nothing to put away, so the key goes on to close
      // what holds it.
      if (field && !asking.on && draft === "") return;
      // Putting this away is what the key did here, so nothing above it — a
      // composer stepping back, a row closing, a sheet's dialog — also acts
      // on the one press.
      event.stopPropagation();
      event.preventDefault();
      if (asking.on) stepBack();
      else close();
    }
  }
</script>

{#snippet carried()}
  <!-- Where tags can be changed every one carries its ×; elsewhere they are
     words, and pressing one is pressing what it sits on. -->
  {#each names as name (name)}
    <Carried
      {name}
      fired={fires?.(name)}
      filed={held?.(name) === true}
      {fixed}
      pending={waiting?.(name) === true}
      filtered={marked?.(name) === true}
      some={partly?.(name)}
      {addable}
      {field}
      {onadd}
      onremove={remove}
    />
  {/each}
{/snippet}

{#snippet entry(classes: string)}
  <!-- svelte-ignore a11y_autofocus -->
  <input
    bind:this={line}
    autofocus={!field}
    bind:value={draft}
    onblur={field || asking.on ? undefined : close}
    inert={asking.on}
    {onkeydown}
    spellcheck="false"
    autocapitalize="off"
    autocomplete="off"
    aria-label={label}
    placeholder={field ? "Add a tag" : ""}
    role="combobox"
    aria-autocomplete="list"
    aria-expanded={(adding || field) && !asking.on && rows.length > 0}
    aria-controls="{id}-tags"
    aria-activedescendant={asking.on ? undefined : active}
    class={classes}
    in:drawOut
  />
{/snippet}

{#snippet place()}
  <!-- The line's place, held whether or not it is open: at least the room the
     line opens at, so the `+` wraps where the line would and opening it moves
     nothing. Open, the line takes what is left of its row. The offer hangs
     from the place rather than the line, which is gone before the offer has
     finished closing. -->
  <span
    class="h-6 min-w-tag-line flex-1 self-start {names.length > 0
      ? 'pl-tag'
      : ''}"
  >
    <span class="block h-full" style="anchor-name: {anchor}">
      {#if adding}
        {@render entry(
          "h-full min-h-6 w-full rounded-tag border border-ink bg-paper px-1.5 text-small outline-none",
        )}
      {:else}
        <!-- Drawn only where it can be taken: selecting a row then moves nothing
         under it. -->
        <button
          bind:this={plus}
          type="button"
          aria-label={addable ? label : undefined}
          aria-hidden={!addable || undefined}
          tabindex={addable ? undefined : -1}
          disabled={!addable}
          onclick={open}
          class="{addable
            ? 'inline-flex'
            : 'hidden'} relative min-h-6 items-center gap-1 rounded-tag border border-dashed border-edge px-1.5 text-small text-muted before:absolute before:-inset-2.5 before:content-['']"
          ><span aria-hidden="true">+</span> tag</button
        >
      {/if}
    </span>
  </span>
{/snippet}

{#snippet inUse()}
  <Offer
    {id}
    {rows}
    {at}
    label="Tags in use"
    {fires}
    onhover={mark}
    ontake={(row) => take(row.label)}
  />
{/snippet}

{#snippet offer()}
  {#if asking.tag !== undefined}
    <Question
      {id}
      tag={asking.tag}
      template={asking.template ?? fires?.(asking.tag)}
      {step}
      {rows}
      {at}
      bind:draft
      {onkeydown}
      onhover={mark}
      ontake={(row) => give(row.value ?? row.label)}
      onleave={close}
    />
  {:else if field && rows.length > 0}
    <div class="basis-full">
      <div
        bind:this={panel}
        class="max-h-72 w-full overflow-y-auto rounded-control border border-rule bg-paper"
      >
        {@render inUse()}
      </div>
    </div>
  {:else if adding && rows.length > 0}
    <Hanging {anchor} {rows}>{@render inUse()}</Hanging>
  {/if}
{/snippet}

{#if field}
  <div class="flex flex-wrap items-center gap-1 px-gutter py-4">
    <span
      class="relative flex min-h-11 basis-full items-center rounded-control border border-rule bg-tag focus-within:border-ink"
    >
      <span aria-hidden="true" class="pl-3 text-muted">#</span>
      {@render entry(
        "min-w-0 flex-1 bg-transparent py-2.5 pr-3 pl-1 caret-ink outline-none placeholder:text-muted",
      )}
    </span>
    <!-- Under the line, where the keyboard leaves them in view: one row while
       it is up, so however many there are the offer stays where it was, and a
       chip's height even with none. A press in it keeps the caret in the line,
       since the keyboard going down would wrap the row under the press. The
       row runs to the sheet's edges, and its padding keeps each ×'s reach
       inside what it clips. -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div
      bind:this={row}
      onmousedown={(event) => event.preventDefault()}
      onscroll={() => {
        if (keyboard.up && row !== null) along = row.scrollLeft;
      }}
      class="-mx-gutter -my-2.5 flex min-h-11 basis-[calc(100%+2*var(--spacing-gutter))] items-center gap-1 px-gutter py-2.5 {keyboard.up
        ? '[scrollbar-width:none] flex-nowrap overflow-x-auto'
        : 'flex-wrap'}"
    >
      {@render carried()}
    </div>
    {@render offer()}
  </div>
{:else}
  {@render carried()}
  {@render place()}
  {@render offer()}
  {#if sheet}
    <Sheet
      title="tags"
      onclose={() => (sheet = false)}
      main={{ label: "Done", onclick: () => (sheet = false) }}
    >
      <TagSet
        bind:this={inner}
        {names}
        {offered}
        {fires}
        {held}
        {waiting}
        {marked}
        {ask}
        {partly}
        field
        {label}
        {onadd}
        {onremove}
      />
      {#snippet foot()}
        <ActionBar label="Tags">
          <BarAction
            icon="check"
            label="Done"
            primary
            onclick={() => (sheet = false)}
          />
        </ActionBar>
      {/snippet}
    </Sheet>
  {/if}
{/if}
