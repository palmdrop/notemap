<script lang="ts">
  import {
    saidBy,
    type CandidateEntry,
    type DestinationCandidates,
  } from "@notemap/client";

  import Box from "$components/primitives/blocks/Box.svelte";
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Lead from "$components/primitives/text/Lead.svelte";
  import Walked from "$components/primitives/composer/Walked.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import { commits } from "$lib/command/keys";
  import { nameOf } from "$lib/destinations/destinations";
  import { caretFollows } from "$lib/input/caret";
  import { client } from "$lib/client/client";
  import {
    completed,
    narrowed,
    readAs,
    resolved,
    takenAs,
    type Form,
  } from "$lib/destinations/candidate-list";
  import { recall, remember } from "$lib/destinations/candidate-cache";
  import { following } from "$lib/motion/motion";
  import { learn } from "$lib/destinations/names.svelte";

  /**
   * The schema-driven control: one line holding the field, with what the
   * destination offers drawn beneath it and narrowed as it is typed into. The
   * line is the value — there is no second control holding the same string, and
   * a place the destination has never heard of is typed rather than browsed to.
   * Under `naming` the line reads the name and the field keeps the value, which
   * is the one case the two come apart: an id nobody can read is not a line
   * anybody can type.
   *
   * The same shape the typed line has, without the hierarchy: `⇥` completes,
   * `↑↓` walks, `⏎` takes the one walked to or settles what was typed. What it keeps that the
   * line has no use for is **descent** — an entry may be somewhere to look
   * further, and this is the only control that can go there.
   */
  let {
    destination,
    capability,
    field,
    label,
    placeholder,
    value,
    durable = false,
    naming = false,
    offeredOnly = false,
    given,
    onchange,
    onrelease,
    claims = true,
  }: {
    destination: string;
    capability: string;
    field: string;
    label: string;
    /** Drawn in the empty line. */
    placeholder?: string;
    /** What the field already holds, which is also what narrows the list. */
    value: string;
    /**
     * Take the form of a value that survives a rename, where the destination
     * offered one. For a decision that fires again — a routing template on a
     * tag for months — rather than one made once, which prefers the readable
     * form and reads it back on the record.
     */
    durable?: boolean;
    /**
     * Type in names rather than in values: the line reads `Reading` while the
     * field keeps `12345`. For a field that may hold only what the destination
     * offered, where nothing is made here and the value is a handle a person
     * did not choose and cannot read.
     */
    naming?: boolean;
    /**
     * May hold only what the destination already has, so a line that is the
     * head of one title alone settles to it, as a whole title does anywhere.
     */
    offeredOnly?: boolean;
    /**
     * What the field's answer depends on — a note's headings depend on which
     * note. Nothing is asked while one of them is still empty, and the line is
     * typed into as it would be with nothing to browse.
     */
    given?: Readonly<Record<string, string>> | undefined;
    onchange: (value: string) => void;
    /** Backspacing out of an empty line: a wrong destination is not a reason to close. */
    onrelease?: () => void;
    /** Takes the caret when drawn, which a form whose first field is something else does not want. */
    claims?: boolean;
  } = $props();

  const id = $props.id();

  type Crumb = {
    readonly label: string;
    readonly scope: string;
    /** Absent where the scope stood in is not itself something the field may hold. */
    readonly value?: string;
  };

  let history = $state<Crumb[]>([]);
  /**
   * The two ways the line and the field come apart, and they are not the same
   * way: `line` is text the field does not hold yet, `filter` is what the list
   * is narrowed by once the line stopped being it. Both absent is the settled
   * state — the line reads the field and the field is the filter.
   */
  let line = $state<string | undefined>(undefined);
  let filter = $state<string | undefined>(undefined);
  let entries = $state<readonly CandidateEntry[]>([]);
  let truncated = $state(false);
  let loading = $state(false);
  let refusal = $state<string | undefined>(undefined);
  let input = $state<HTMLInputElement | undefined>(undefined);

  /** Where `↑↓` stands, and whether it has been used since the list last changed. */
  let at = $state(0);
  let moved = $state(false);
  /**
   * The name the destination gave for a value its own answer never mentioned.
   * A browse is one page on purpose — are.na's is — so a template pinned to a
   * channel outside it has no name in the list, and asking is the only way to
   * read one back.
   */
  let named = $state<
    { readonly value: string; readonly label: string } | undefined
  >(undefined);
  /** What has already been asked about, so settling and reading never ask twice. */
  let askedFor = $state<string | undefined>(undefined);
  /** Whether the whole answer has been asked for, past the handful drawn by default. */
  let expanded = $state(false);

  /**
   * How many of an answer are drawn before one is asked for. An account of two
   * hundred are.na channels is a wall of names nobody reads, and the field
   * above is the way through it — so the list starts as a sample of what is
   * there and typing is what narrows it. Beyond the handful, `more` asks.
   */
  const HANDFUL = 8;

  const scope = $derived(history.at(-1)?.scope);
  const here = $derived(history.at(-1));

  /** The form the field keeps, and the form the line is typed in. */
  const keeps = $derived<Form>(durable ? "durable" : "value");
  const typing = $derived<Form>(naming ? "label" : keeps);

  /** What the page calls what the field holds, where it holds it at all. */
  const onPage = $derived(naming ? readAs(entries, value, keeps) : value);

  /**
   * Nothing on the page answers for it, so its name is a question rather than
   * an absence: a value typed by hand has none, and one past the end of a
   * capped answer has one nobody here has been told.
   */
  const unnamed = $derived(
    naming && value !== "" && !loading && onPage === value,
  );

  /** What the line reads: the page's name for it, the asked-for one, or the value. */
  const read = $derived(
    onPage !== value ? onPage : named?.value === value ? named.label : value,
  );

  const text = $derived(line ?? read);

  /**
   * What narrows the list, which is what was **typed** and not what is read.
   * The two are the same string until they are not: `⇥` walking writes an
   * answer into the field and the typed stem goes on filtering, or the line is
   * reading a name and nothing has been typed at all — narrowing by either
   * would leave the list holding the one thing already held.
   */
  const filtering = $derived(filter ?? line ?? (naming ? "" : text));

  /** Everything that matches, which is not all of what is drawn. */
  const matching = $derived(narrowed(entries, filtering));

  /**
   * What is drawn, and what the keyboard walks — the two being one list, since
   * a keyboard reaching a row the eye cannot see is a walk into nothing.
   */
  const shown = $derived(expanded ? matching : matching.slice(0, HANDFUL));

  /** Nothing to draw beneath the line, which then takes no room either. */
  const bare = $derived(
    !loading && refusal === undefined && entries.length === 0,
  );

  const rest = $derived(matching.length - shown.length);

  // The place is what a composer with a destination in its chrome is for, so
  // the caret is here rather than waiting to be clicked into — unless this
  // field depends on another, which is then where the caret belongs.
  $effect(() => {
    if (claims && given === undefined) input?.focus();
  });

  /**
   * The same string for the same `given`, so typing into this field — which
   * hands down a fresh object every keystroke — does not ask again.
   */
  const givenKey = $derived(given === undefined ? "" : JSON.stringify(given));
  const waiting = $derived(
    given !== undefined && Object.values(given).some((each) => each === ""),
  );

  $effect(() => {
    // Whatever the caret was on stops meaning anything once the list beneath it
    // has changed — and a handful of a *different* set is a handful again.
    void matching;
    at = 0;
    moved = false;
    expanded = false;
  });

  // Every answer but the newest is dropped: descending and coming straight
  // back leaves two asks in flight, and without this the slower one paints
  // its entries under the crumb trail of the scope already left.
  let asking = 0;

  $effect(() => {
    const held =
      givenKey === ""
        ? undefined
        : (JSON.parse(givenKey) as Record<string, string>);
    const asked = {
      destination,
      capability,
      field,
      ...(scope === undefined ? {} : { scope }),
      ...(held === undefined ? {} : { given: held }),
    };
    const mine = (asking += 1);

    if (waiting) {
      entries = [];
      truncated = false;
      refusal = undefined;
      loading = false;
      return;
    }

    // What it answered last time, drawn while it answers again. The ask still
    // goes out, so this is only ever stale for as long as the round trip —
    // which is exactly the wait it exists to fill.
    const kept = recall(asked);
    if (kept === undefined) {
      loading = true;
    } else {
      entries = kept.entries;
      truncated = kept.truncated;
      loading = false;
    }
    refusal = undefined;

    void (async () => {
      try {
        const answer = await client.destinations.candidates(destination, asked);
        if (mine !== asking) return;
        if (answer.kind === "answered") remember(asked, answer);
        applied(answer);
      } catch (error) {
        if (mine !== asking) return;
        // What was held is kept rather than blanked: a browse that failed is
        // not evidence the last answer was wrong, and the field is typed
        // either way.
        if (kept === undefined) {
          entries = [];
          truncated = false;
        }
        refusal = saidBy(error);
      } finally {
        if (mine === asking) loading = false;
      }
    })();
  });

  // Every answer but the newest is dropped, on the browse's own terms.
  let namingAsk = 0;

  /**
   * Asked only where the page had nothing to say, so the ordinary channel —
   * one the browse already listed — costs no request at all. Left as it stands
   * where the destination has nothing by that name either: a place typed by
   * hand is not one it offered, and drawing something else over it would hide
   * what is about to be written.
   */
  $effect(() => {
    if (unnamed && askedFor !== value) void askName(value);
  });

  /**
   * What the destination makes of a value its own page did not carry. It
   * answers the two cases the page cannot: a template pinned to a channel past
   * the end of one, and a **slug typed by hand** for a channel that is not in
   * the account's own listing at all — which resolves to the lasting form here
   * rather than staying a name that rots.
   *
   * Nothing by that name is an answer too, and the value stands as written.
   */
  async function askName(wanted: string): Promise<void> {
    askedFor = wanted;
    const mine = (namingAsk += 1);

    try {
      const answer = await client.destinations.named(destination, {
        capability,
        field,
        value: wanted,
      });
      if (mine !== namingAsk) return;

      if (answer.kind !== "answered" || answer.entry === undefined) {
        named = undefined;
        return;
      }

      const kept = takenAs(answer.entry, keeps);
      learn(
        { destination, capability, field, value: kept },
        answer.entry.label,
      );
      named = { value: kept, label: answer.entry.label };
      askedFor = kept;
      if (kept !== wanted) onchange(kept);
    } catch {
      // A name that could not be asked for is a name nobody has: the field
      // reads as it stands, which is what it did before anyone asked.
      if (mine === namingAsk) named = undefined;
    }
  }

  function applied(answer: DestinationCandidates): void {
    if (answer.kind === "answered") {
      entries = answer.entries;
      truncated = answer.truncated;
      refusal = undefined;
      remembered(answer.entries);
      return;
    }

    entries = [];
    truncated = false;
    refusal =
      answer.kind === "not-offered" ? "cannot be browsed here" : answer.detail;
  }

  /**
   * Every name this answer carries, kept for the surfaces that ask nothing —
   * a template list, a routing record. Browsing once is what teaches them.
   */
  function remembered(answered: readonly CandidateEntry[]): void {
    for (const entry of answered) {
      for (const form of ["value", "durable"] as const) {
        const held = entry[form];
        if (held !== undefined) {
          learn(
            { destination, capability, field, value: String(held) },
            entry.label,
          );
        }
      }
    }
  }

  /**
   * An entry may be somewhere to look, something to take, or both, and the
   * three are drawn the same way: opening descends where there is anywhere to
   * descend to, and takes the value otherwise.
   */
  function open(entry: CandidateEntry): void {
    if (entry.scope === undefined) {
      if (entry.value !== undefined) took(takenAs(entry, keeps));
      if (caretFollows()) input?.focus();
      return;
    }
    filter = undefined;
    history = [
      ...history,
      {
        label: entry.label,
        scope: entry.scope,
        ...(entry.value === undefined ? {} : { value: String(entry.value) }),
      },
    ];
    if (caretFollows()) input?.focus();
  }

  function back(): void {
    filter = undefined;
    history = history.slice(0, -1);
  }

  function take(): void {
    if (here?.value !== undefined) took(here.value);
  }

  /** Settled from the list rather than typed, so the line goes back to reading the field. */
  function took(next: string): void {
    line = undefined;
    onchange(next);
  }

  /**
   * Emptying the field, not choosing the top: what an empty value means is
   * the schema's business — for `create` it is the vault's own root.
   * Offered only at the top, since `back` is what leaves a scope.
   */
  function clear(): void {
    took("");
  }

  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Tab" && !event.shiftKey) {
      // With nothing to complete and nothing matching it does nothing, rather
      // than handing focus to whatever is next: the line is what the composer
      // is for, and leaving it is `⇧⇥` or the pointer.
      event.preventDefault();

      // Completion is the first press and only the first. Once the walk has
      // started, the field holds an answer rather than a name being typed, and
      // completing what was typed again would put the shared prefix back and
      // walk the same two answers forever.
      if (filter === undefined) {
        const finished = completed(entries, text, typing);
        if (finished !== undefined) {
          filter = text;
          typedIn(finished);
          return;
        }
      }

      // Completed as far as they agree, and there is still more than one: the
      // key walks them from here. A name shares its first letters with four
      // others far more often than it is the only one, and pressing `⇥` again
      // is what a person does about it.
      walk(filter ?? text);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (shown.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : shown.length - 1;
      at = moved
        ? (at + step) % shown.length
        : event.key === "ArrowDown"
          ? 0
          : shown.length - 1;
      moved = true;
      return;
    }

    if (event.key === "Enter") {
      // The surface routes on it, after what was typed is settled.
      if (commits(event)) {
        settle();
        return;
      }
      event.preventDefault();

      const picked = shown[at];
      if (moved && picked !== undefined) open(picked);
      else settle();
      return;
    }

    if (event.key === "Backspace" && text === "") {
      event.preventDefault();
      onrelease?.();
    }
  }

  /**
   * The next thing still matching what was typed, in the order the destination
   * answered them, wrapping at the end. It takes the value rather than only
   * lighting a row: the field is the value here, so a walk that left it alone
   * would be a walk to nowhere.
   */
  function walk(typed: string): void {
    const hits = narrowed(entries, typed).filter(
      (entry) => entry.value !== undefined,
    );
    if (hits.length === 0) return;

    const here = hits.findIndex((entry) => takenAs(entry, keeps) === value);
    const next = hits[(here + 1) % hits.length];
    if (next === undefined) return;

    filter = typed;
    took(takenAs(next, keeps));
  }

  /**
   * A title typed becomes the value it names, at the two moments the line is
   * done being typed — committing from it, and leaving it. Never on a
   * keystroke: "Reading" would become a channel while "Reading Notes" was
   * still being written.
   */
  function settle(): void {
    if (line === undefined) {
      // The line is reading the field rather than writing it, so there is
      // nothing here to resolve — and resolving a name back to the value it
      // already stands for would re-point the field on a blur nobody typed in.
      if (naming) return;

      const meant = resolved(entries, text, keeps, offeredOnly);
      if (meant !== undefined) onchange(meant);
      return;
    }

    // Taken as written where the page knows nothing of it — an answer is one
    // page of what a destination holds, and a channel it did not mention
    // delivers perfectly well. The ask that follows is what turns a **slug**
    // typed for a channel outside the page into the form that survives a
    // rename, and it happens through the effect above rather than here.
    const written = line;
    took(resolved(entries, written, keeps, offeredOnly) ?? written);
  }

  /**
   * A keystroke. It is the value where the line holds one, and only a way to
   * find an entry where it holds a name — there the field keeps what it had
   * until the line is done being typed.
   */
  function typedIn(next: string): void {
    if (naming) line = next;
    else onchange(next);
  }

  const active = $derived(
    moved && shown[at] !== undefined ? `${id}-candidate-${at}` : undefined,
  );
</script>

<!-- Pressing a row or an action keeps the caret in the field. -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  onmousedown={(event) => {
    if (event.target !== input) event.preventDefault();
  }}
>
  <div
    class="relative flex min-h-11 items-center rounded-control border border-rule bg-tag focus-within:border-ink"
  >
    <input
      bind:this={input}
      value={text}
      oninput={(event) => {
        // Typed over: the walk is over too, and the line is the filter again.
        filter = undefined;
        typedIn(event.currentTarget.value);
      }}
      onblur={settle}
      {onkeydown}
      spellcheck="false"
      autocapitalize="off"
      autocomplete="off"
      aria-label={label}
      role="combobox"
      aria-autocomplete="list"
      aria-expanded={shown.length > 0}
      aria-controls="{id}-entries"
      aria-activedescendant={active}
      {placeholder}
      class="min-w-0 flex-1 bg-transparent px-3 py-2.5 caret-ink outline-none placeholder:text-muted"
    />
    {#if here === undefined && text !== ""}
      <button
        type="button"
        onclick={clear}
        class="grid min-h-11 min-w-11 shrink-0 place-items-center text-muted hover:text-ink"
      >
        <Icon name="close" label="Clear" class="size-4" />
      </button>
    {/if}
  </div>

  {#if here !== undefined}
    <div class="mt-2.5 flex flex-wrap items-center gap-2">
      <Box icon="back" onclick={back}>Back</Box>
      {#if here.value !== undefined}
        <Box icon="check" onclick={take}>Use {here.label}</Box>
      {/if}
    </div>
  {/if}

  <div {@attach following}>
    <div class="flow-root">
      <div
        id="{id}-entries"
        role="listbox"
        aria-label="{label} candidates"
        class={bare ? "" : "mt-2.5"}
      >
        {#if loading}
          <p><Asking subject={nameOf(destination)} /></p>
        {:else if refusal !== undefined && entries.length === 0}
          <p>{refusal}</p>
        {:else}
          {#if refusal !== undefined}
            <!-- Held from the last ask, and the ask that just failed said so.
               Drawn rather than dropped: the field is typed either way. -->
            <p><Lead lead={refusal} rest="showing what it said before" /></p>
          {/if}
          {#each shown as entry, index (entry.scope ?? String(entry.value))}
            {@const picked = moved && at === index}
            <Walked
              id={picked ? `${id}-candidate-${index}` : undefined}
              on={picked}
              held={entry.value !== undefined &&
                takenAs(entry, keeps) === value}
              ontake={() => open(entry)}
            >
              <span
                class="-mx-gutter flex min-h-target items-center gap-2 border-b border-rule px-gutter {picked
                  ? 'bg-ink text-paper'
                  : ''}"
              >
                {#if entry.scope !== undefined}<Icon
                    name="folder"
                    class="size-5 flex-none"
                  />{/if}
                <span class="min-w-0 truncate"
                  >{entry.scope !== undefined
                    ? `${entry.label}/`
                    : entry.label}</span
                >
              </span>
            </Walked>
          {/each}

          {#if rest > 0}
            <!-- The handful is a sample, not the answer: typing narrows it, and
               this asks for the whole of what was already fetched. -->
            <div class="mt-2">
              <Box onclick={() => (expanded = true)}>{rest} more</Box>
            </div>
          {/if}
          {#if shown.length === 0 && entries.length > 0}
            <p class="text-muted">Nothing here matches.</p>
          {/if}
          {#if truncated && expanded}
            <!-- The destination held more than it answered, which is its own
               limit rather than this one. -->
            <p class="text-muted">And more than it answered.</p>
          {/if}
        {/if}
      </div>
    </div>
  </div>
</div>
