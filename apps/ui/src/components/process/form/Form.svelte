<script lang="ts">
  import { onMount, tick, untrack } from "svelte";

  import type { RoutingTemplate } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Box from "$components/primitives/blocks/Box.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import ComposerTags from "$components/routing/ComposerTags.svelte";
  import type { Command, Subject } from "$lib/command/command";
  import { reaches } from "$lib/command/dispatch";
  import { chordFor } from "$lib/command/binding.svelte";
  import { chord, commits, writing } from "$lib/command/keys";
  import { publish, published } from "$lib/command/stack.svelte";

  import Preview from "../Preview.svelte";
  import type { Route } from "../route.svelte";
  import Locked from "./Locked.svelte";
  import { lookForFolder } from "./looking.svelte";
  import OpenChoice from "./OpenChoice.svelte";
  import OpenListed from "./OpenListed.svelte";
  import OpenPlace from "./OpenPlace.svelte";
  import OpenText from "./OpenText.svelte";
  import OpenWhere from "./OpenWhere.svelte";
  import type { Question } from "./questions.svelte";
  import { SEND, Walk, WHERE, type Stood } from "./walk.svelte";

  /**
   * A route decided as one form, on the page and in the box alike: its
   * questions from the top down, each open or locked on its answer, then the
   * tags, the words, what will be written, and Route. Where a person stands is
   * where the focus is.
   */
  let {
    route,
    stood,
    onsend,
    onpage,
    onleave,
  }: {
    route: Route;
    /** Where the person stood, in a form drawn somewhere else before this. */
    stood?: Stood | undefined;
    onsend: () => Promise<void>;
    /** To the route page with what is answered, from a form that is not on it. */
    onpage?: (stood: Stood) => void;
    /** Out of the surface it is on, where that is the form's to answer for. */
    onleave?: () => void;
  } = $props();

  const { decision, questions, choosing, previewing, release } = untrack(
    () => route,
  );

  lookForFolder(decision);

  const TAGS = "tags";
  const WORDS = "words";
  const PREVIEW = "preview";

  const walk = new Walk(() => [
    ...questions.all,
    { id: TAGS },
    { id: WORDS },
    ...(route.previewed ? [{ id: PREVIEW }] : []),
    { id: SEND },
  ]);

  let root = $state<HTMLElement | undefined>(undefined);
  let list = $state<HTMLElement>();
  let typing = $state<HTMLTextAreaElement | undefined>(undefined);
  let tagging = $state<ComposerTags>();

  /** Asked for by a person, so the focus comes here from wherever it was. */
  let claims = true;
  let claimed = $state(0);

  /** Route was taken before its folder had been looked for, and goes on once it has. */
  let awaiting = $state(false);

  /** What a person does here, by key or by pointer. */
  function act(deed: () => void): void {
    awaiting = false;
    deed();
    claims = true;
    claimed += 1;
  }

  /** Back to where the person stood, once something over the form has gone. */
  export function claim(): void {
    act(() => undefined);
  }

  function stopOf(id: string): HTMLElement | undefined {
    return [...(root?.querySelectorAll<HTMLElement>("[data-stop]") ?? [])].find(
      (one) => one.dataset["stop"] === id,
    );
  }

  /** What holds the focus while a person stands where they stand. */
  function standing(): HTMLElement | undefined {
    const stop = stopOf(walk.at);
    if (walk.at === SEND) return stop?.querySelector("button") ?? undefined;
    if (!walk.open) return stop;
    const inside = walk.typing
      ? stop?.querySelector<HTMLElement>("input")
      : stop?.querySelector<HTMLElement>('[data-walk="on"]');
    return inside ?? stop;
  }

  /** Whether nothing outside the form has the focus. */
  function free(): boolean {
    const focused = document.activeElement;
    return focused === null || (root !== undefined && nearby(focused, root));
  }

  function nearby(focused: Element, form: HTMLElement): boolean {
    return form.contains(focused) || focused.contains(form);
  }

  $effect(() => {
    void [walk.at, walk.open, walk.typing, walk.marked, walk.steps, claimed];
    const mine = claims;
    claims = false;
    if (!mine && !untrack(free)) return;

    const target = standing();
    if (target === undefined) return;
    const row = root?.querySelector('[data-walk="on"]');
    (row ?? target).scrollIntoView({ block: "nearest" });

    // In the tags and the words the focus is on something of their own.
    const focused = document.activeElement;
    if (target === focused) return;
    if (!walk.open && target !== root && target.contains(focused)) return;
    target.focus({ preventScroll: true });
    if (target instanceof HTMLInputElement) {
      target.setSelectionRange(target.value.length, target.value.length);
    }
  });

  // An answer goes on once what it leads to is known, unless the person has
  // gone elsewhere meanwhile.
  $effect(() => {
    if (!walk.going || !questions.known) return;
    untrack(() => {
      walk.onward();
      // On the row that was refused, which says why and can be asked again.
      if (walk.at === WHERE) walk.mark = decision.turnedDown;
    });
  });

  $effect(() => {
    if (!awaiting) return;
    if (walk.at !== SEND) awaiting = false;
    else if (!decision.folderUnseen) {
      untrack(() => {
        awaiting = false;
        // Not from under a question asked over the form meanwhile.
        if (reaches(commands, published())) void commit();
      });
    }
  });

  $effect(() => {
    if (decision.editing) typing?.focus();
  });

  onMount(() => {
    const { chosen, applied } = decision.held;
    if (chosen === undefined && applied === undefined) walk.goTo(WHERE);
    else if (questions.known) walk.resume(stood);
    else {
      walk.stand(WHERE);
      walk.going = true;
    }
  });

  /**
   * A press is under way. The open question stays open until it is over:
   * closing it moves everything under it from below the pointer.
   */
  let pressing = false;

  function onpointerdown(event: PointerEvent): void {
    pressing =
      event.target instanceof Node && root?.contains(event.target) === true;
  }

  /** Over once the click it makes, if any, has been heard. */
  function released(): void {
    if (!pressing) return;
    setTimeout(() => {
      pressing = false;
      const focused = document.activeElement;
      if (root?.contains(focused) === true) standAt(focused);
    });
  }

  /** The focus taken somewhere by the pointer or by `⇥` is where a person stands. */
  function onfocusin(event: FocusEvent): void {
    if (!pressing) standAt(event.target);
  }

  function standAt(target: EventTarget | null): void {
    if (!(target instanceof HTMLElement)) return;
    const id = target.closest<HTMLElement>("[data-stop]")?.dataset["stop"];
    if (id === undefined) return;
    if (id !== walk.at) {
      walk.stand(id);
      return;
    }
    if (!walk.open) return;
    if (target instanceof HTMLInputElement) walk.typing = true;
    else if (target.dataset["key"] !== undefined) {
      walk.typing = false;
      walk.mark = target.dataset["key"];
    } else walk.typing = false;
  }

  function open(question: Question): void {
    if (question.how.by !== "template") {
      walk.goTo(question.id);
      return;
    }
    const { field } = question.how;
    decision.unpin();
    walk.meetAll();
    // A heading whose note is still to be answered is not asked before it.
    const asked = questions.all.some((one) => one.id === field.name);
    walk.goTo(asked ? field.name : (questions.missing?.id ?? WHERE));
  }

  /** Opens what is stood on, where that is not a row of an open question. */
  function enter(): void {
    const question = questions.all.find((one) => one.id === walk.at);
    if (question !== undefined) open(question);
    else if (walk.at === WORDS) edit();
    else if (walk.at === SEND) void commit();
    else if (walk.at === TAGS) tag();
  }

  function tag(): void {
    walk.stand(TAGS);
    tagging?.add();
  }

  function edit(): void {
    walk.stand(WORDS);
    if (decision.edit()) void tick().then(() => typing?.focus());
  }

  function settled(): void {
    decision.done();
    typing?.blur();
  }

  function take(template: RoutingTemplate): void {
    walk.stand(WHERE);
    walk.forget((id) => id !== WHERE);
    walk.going = true;
    void choosing.take(template);
  }

  /**
   * Routes, what is open answered first by the row stood on. On a folder it
   * goes into it, and with a question unanswered it opens that one instead.
   */
  async function commit(): Promise<void> {
    if (decision.busy) return;
    if (!walk.answer()) {
      claim();
      return;
    }
    if (!questions.known) return;
    if (questions.missing !== undefined) {
      const { missing } = questions;
      act(() => walk.goTo(missing.id));
      return;
    }
    if (!questions.settled) return;
    act(() => walk.stand(SEND));
    if (decision.folderUnseen) {
      awaiting = true;
      return;
    }
    route.scrolled = list?.scrollTop ?? 0;
    await onsend();
    // The button could not hold the focus while it was sending.
    if (decision.said !== "" && free()) claim();
  }

  const on = $derived<Subject>({ kind: "capture", item: decision.item });

  const send = $derived<Command>({
    id: "commit",
    label: "Route",
    on,
    primary: true,
    whileWriting: true,
    run: () => void commit(),
  });

  const page = $derived<Command | undefined>(
    onpage === undefined
      ? undefined
      : {
          id: "open",
          label: "Open as a page",
          on,
          refusal: decision.busy ? "the route is being sent" : undefined,
          run: () => onpage(walk.hold()),
        },
  );

  /** What is open in the form closes before the surface does. */
  const out = $derived.by((): Command | undefined => {
    if (walk.choosing) {
      return {
        id: "back",
        label: "Leave it as it was",
        run: () => act(() => walk.close()),
      };
    }
    if (decision.editing) {
      return {
        id: "back",
        label: "Use these words",
        run: () => act(settled),
      };
    }
    return onleave === undefined ? undefined : { id: "back", run: onleave };
  });

  const commands = (): readonly Command[] => [
    send,
    { id: "down", run: () => act(() => walk.move(1)) },
    { id: "up", run: () => act(() => walk.move(-1)) },
    { id: "step-back", run: () => act(() => walk.back()) },
    { id: "step-in", run: () => act(() => walk.into()) },
    {
      id: "select",
      run: () => act(() => (walk.open ? walk.take() : enter())),
    },
    { id: "search", run: () => act(() => walk.toLine()) },
    { id: "tag", on, run: () => act(tag) },
    {
      id: "edit",
      on,
      refusal: decision.assetsOnly ? "only the attachments go" : undefined,
      run: () => act(edit),
    },
    ...(page === undefined ? [] : [page]),
    ...(out === undefined ? [] : [out]),
  ];
  publish(commands);

  /**
   * A press that takes an answer takes one, however long it is held: the next
   * question, or Route, would be answered before it was seen.
   */
  function onheld(event: KeyboardEvent): void {
    if (!event.repeat) return;
    const typed = event.target instanceof HTMLTextAreaElement;
    const takes =
      event.key === "Enter"
        ? !typed || commits(event)
        : chord(event) === chordFor("select") && !writing(event.target);
    if (!takes || !reaches(commands, published())) return;
    event.preventDefault();
    event.stopPropagation();
  }

  /** The keys that are always the same, beside the ones a person can choose. */
  function onkeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || writing(event.target)) return;
    // One a person chose for something here is that.
    if (commands().some((one) => chordFor(one.id) === chord(event))) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }
    const deed = {
      ArrowDown: () => walk.move(1),
      ArrowUp: () => walk.move(-1),
      ArrowLeft: () => walk.back(),
      ArrowRight: () => walk.into(),
      Backspace: () => walk.back(),
    }[event.key];
    if (deed === undefined || !reaches(commands, published())) return;
    event.preventDefault();
    act(deed);
  }
</script>

<svelte:window
  onkeydowncapture={onheld}
  {onkeydown}
  {onpointerdown}
  onmouseup={released}
  onpointercancel={released}
/>

<div
  bind:this={root}
  {onfocusin}
  data-form
  class="flex min-h-0 flex-1 flex-col"
>
  <div bind:this={list} class="min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-3">
    {#each questions.all as question (question.id)}
      {#if walk.open && walk.at === question.id}
        {@const { how } = question}
        {@const { chosen, capability } = decision.held}
        {#if how.by === "where"}
          <OpenWhere {question} {walk} {decision} {choosing} {release} />
        {:else if how.by === "choice"}
          <OpenChoice {question} {walk} {...how} />
        {:else if how.by === "text"}
          <OpenText {question} {walk} {decision} field={how.field.name} />
        {:else if chosen !== undefined && capability !== undefined}
          {#if how.by === "place"}
            <OpenPlace
              {question}
              {walk}
              {decision}
              field={how.field}
              named={how.named}
              destination={chosen}
              {capability}
            />
          {:else if how.by === "listed"}
            <OpenListed
              {question}
              {walk}
              {decision}
              field={how.field}
              destination={chosen}
              {capability}
              icon={choosing.lookOf(chosen).icon}
            />
          {/if}
        {/if}
      {:else}
        <Locked
          id={question.id}
          label={question.label}
          value={question.value}
          unset={question.unset}
          stood={walk.at === question.id}
          onopen={() => act(() => open(question))}
        />
      {/if}
    {/each}
    {#if !questions.known}
      <p class="m-0 px-3 py-2"><Asking subject={questions.destination} /></p>
    {/if}

    <div
      data-stop={TAGS}
      tabindex="-1"
      role="group"
      aria-label="tags"
      class="mt-2 grid min-h-9.5 grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-2 border px-3 py-1.5 outline-none {walk.at ===
      TAGS
        ? 'border-ink'
        : 'border-transparent'}"
    >
      <span class="text-small" title="The item's own, on every route it takes"
        >tags</span
      >
      <ComposerTags
        bind:this={tagging}
        item={decision.item.id}
        names={route.tags}
        templates={route.summary?.templates ?? []}
        ontemplate={(template) => act(() => take(template))}
      />
    </div>

    {#if decision.editing && !decision.assetsOnly}
      <div data-stop={WORDS} class="my-1.5 border border-ink p-3">
        <textarea
          bind:this={typing}
          bind:value={decision.words}
          aria-label="words"
          rows="5"
          onkeydown={(event) => {
            if (event.key !== "Escape" || event.isComposing) return;
            event.preventDefault();
            act(settled);
          }}
          class="w-full resize-y bg-transparent outline-none"></textarea>
        <div class="mt-2 flex gap-2">
          <Box icon="undo" onclick={() => act(() => decision.keep())}
            >Restore</Box
          >
          <Box icon="check" onclick={() => act(settled)}>Use these words</Box>
        </div>
      </div>
    {:else}
      <Locked
        id={WORDS}
        label="words"
        {...route.wordsGone}
        stood={walk.at === WORDS}
        onopen={() => act(edit)}
      />
    {/if}

    {#if route.previewed}
      <div
        data-stop={PREVIEW}
        tabindex="-1"
        role="group"
        aria-label="What will be written"
        class="mt-3 border outline-none {walk.at === PREVIEW
          ? 'border-ink'
          : 'border-transparent'}"
      >
        {#if previewing.shown !== undefined || previewing.pending}
          <Preview
            title="What will be written"
            shown={previewing.shown}
            place={decision.previewPlace}
            attachments={decision.attachments}
            asking={previewing.pending}
            subject={questions.destination}
          />
        {:else}
          <p role="status" class="m-0 px-3 py-2 text-danger">
            {previewing.failed}
          </p>
        {/if}
      </div>
    {/if}

    {#if awaiting}
      <p
        {@attach (waits) => waits.scrollIntoView({ block: "nearest" })}
        class="m-0 px-3 py-2"
      >
        <Asking subject={questions.destination} />
      </p>
    {/if}
    {#if questions.stuck}
      <p role="status" class="m-0 px-3 py-2">
        Nothing can be routed to {questions.destination}
      </p>
    {/if}
    {#if decision.said !== ""}
      <p
        role="status"
        {@attach (said) => said.scrollIntoView({ block: "nearest" })}
        class="m-0 px-3 py-2 text-danger"
      >
        {decision.said}
      </p>
    {/if}
  </div>

  <div class="flex-none">
    <ActionBar label="Route">
      {#if page !== undefined}
        <BarAction icon="next" command={page} />
      {/if}
      <div class="contents" data-stop={SEND}>
        <BarAction
          icon="route"
          working={decision.busy}
          command={send}
          waiting={!decision.busy && !questions.settled}
          stood={walk.at === SEND}
          onrefused={() => void commit()}
        />
      </div>
    </ActionBar>
  </div>
</div>
