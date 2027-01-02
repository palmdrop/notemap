<script lang="ts">
  import { onMount, untrack } from "svelte";

  import type { Item } from "@notemap/client";

  import { resolve } from "$app/paths";
  import { page } from "$app/state";
  import AttachedLines from "$components/item/AttachedLines.svelte";
  import AttachedPictures from "$components/item/AttachedPictures.svelte";
  import Routing from "$components/item/Routing.svelte";
  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Stamp from "$components/primitives/marks/Stamp.svelte";
  import Unfurls from "$components/unfurl/Unfurls.svelte";
  import { client } from "$lib/client/client";
  import type { Command, Subject } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { publish } from "$lib/command/stack.svelte";
  import { aboutItem } from "$lib/item/excerpt";
  import { headed } from "$lib/frame/heading.svelte";
  import {
    answer,
    leave,
    opened,
    question,
    type Open,
  } from "$lib/frame/leaving.svelte";
  import { nameOf } from "$lib/destinations/destinations";
  import { rise } from "$lib/motion/motion";
  import { orderFor } from "$lib/list/order";
  import { DISCARD, MANUAL } from "$lib/routing/processing";
  import { reachable } from "$lib/client/reachable.svelte";
  import { trail } from "$lib/frame/trail.svelte";
  import { itemHref } from "$components/item/href";
  import { templateFromHref } from "$components/settings/href";

  import Check from "./Check.svelte";
  import Discarding from "./Discarding.svelte";
  import Form from "./form/Form.svelte";
  import Sent from "./form/Sent.svelte";
  import How from "./How.svelte";
  import Place from "./Place.svelte";
  import Questions from "./Questions.svelte";
  import { Route, taken } from "./route.svelte";
  import Routed from "./Routed.svelte";
  import Where from "./Where.svelte";

  /**
   * The route page: the item beside the form that decides where it goes, or on
   * a phone its steps one at a time, then the route just made in their place.
   */
  let { item }: { item: Item } = $props();

  const queue = client.queue;
  const pool = reachable();
  const offline = $derived(!pool.yes);

  /**
   * What the item carries, read from the client's held copy rather than the
   * item this opened on: a tag taken here lands on the held copy first, and
   * the row draws it taken the moment it does.
   */
  const held = $derived(client.held(item.id));
  const route = new Route(
    () => item,
    () => $held ?? item,
    () => offline,
  );
  const { decision, steps, previewing, sending, choosing, release } = route;

  /** Begun in the quick route, and opened here to be gone on with. */
  const carried = untrack(() => taken(item.id));
  if (carried !== undefined) route.resume(carried);

  function edit(): void {
    if (decision.edit() && steps.onPhone) void steps.goTo("check");
  }

  // On a phone back takes a step back before it leaves the route, as it puts a
  // sheet away before it leaves a page.
  $effect(() => {
    if (
      !steps.onPhone ||
      steps.at === 0 ||
      sending.routed !== undefined ||
      typeof CloseWatcher === "undefined"
    )
      return;
    const watcher = new CloseWatcher();
    watcher.onclose = () => steps.backward();
    return () => watcher.destroy();
  });

  // The queue is what `next` walks, and a deep link arrives without one.
  onMount(() => {
    route.load();

    if (!$queue.items.some((one) => one.id === item.id)) {
      void client
        .enter("queue", orderFor("queue", page.url))
        .catch(() => undefined);
    }
  });

  headed(() => ({
    title: sending.routed === undefined ? "route" : "routed",
    out: {
      icon: "close",
      label: "Close",
      run: back,
      esc: () => (decision.editing ? decision.done() : back()),
    },
    ...(steps.onPhone && sending.routed === undefined
      ? {
          aside: `${steps.word}  ${String(steps.at + 1)} of ${String(steps.names.length)}`,
        }
      : {}),
    ...(steps.onPhone ? { under: aboutItem(item) } : {}),
  }));

  /**
   * Back to where the route began. Opened at its address, there is nowhere
   * before it, and the queue takes its place.
   */
  function back(): void {
    leave(() => trail.leave(resolve("/")));
  }

  let form = $state<Form>();
  /** Where the form begins, until it has been sent: it comes back standing on Route. */
  let stood = $state.raw(carried?.stood);

  function sendForm(): Promise<void> {
    stood = undefined;
    return sending.send();
  }

  /** A route begun and not sent, which every way off the page asks about. */
  const begun: Open = {
    get about() {
      return aboutItem(item);
    },
    changed: () => route.begun,
    save: () => Promise.resolve(false),
    revert: () => undefined,
    resume: () => form?.claim(),
  };

  onMount(() => opened(begun));

  const on = $derived<Subject>({ kind: "capture", item });

  // Routing is the one command that fires with the caret in a field: the
  // decision is finished there, and reaching for the mouse to send it is the
  // gesture this surface exists to spare.
  const send = $derived<Command>({
    id: "commit",
    label: "Route",
    on,
    primary: true,
    whileWriting: true,
    refusal: decision.ready ? undefined : steps.whyNot,
    run: () => void sending.send(),
  });

  // Once it is routed, on is where the decision goes: past the last one held,
  // or back to a queue with nothing left in it.
  const next = $derived<Command>(
    sending.routed !== undefined
      ? { id: "next", primary: true, run: () => sending.advance() }
      : {
          id: "next",
          refusal:
            sending.around.next === undefined ? "last in the queue" : undefined,
          run: () => leave(() => sending.walk(sending.around.next)),
        },
  );

  const discard = $derived<Command>({
    id: "discard",
    on,
    alarm: true,
    refusal: choosing.unusable[DISCARD],
    run: () => choosing.choose(DISCARD),
  });

  const manual = $derived<Command>({
    id: "manual",
    on,
    refusal: choosing.unusable[MANUAL],
    run: () => choosing.choose(MANUAL),
  });

  /** The route made here last, taken back while it is still in flight. */
  const cancel = $derived.by((): Command | undefined => {
    const record = sending.takeable?.record;
    if (record === undefined) return undefined;
    return {
      id: "cancel-route",
      on: {
        kind: "record",
        id: record.id,
        name:
          record.target.kind === "destination"
            ? nameOf(record.target.destination)
            : "by hand",
      },
      run: () => sending.takeBack(record),
    };
  });

  /** Where a route just made leads, besides on to the next item. */
  const after = $derived.by((): readonly Command[] => {
    if (sending.routed === undefined) return [];
    const { record } = sending.routed;
    return [
      {
        id: "process",
        label: "Route it somewhere else too",
        on,
        run: () => {
          sending.routed = undefined;
          steps.at = 0;
        },
      },
      ...(sending.savable
        ? [
            {
              id: "save-template" as const,
              label: "Save this as a template",
              on,
              href: templateFromHref(item.id, record.id),
            },
          ]
        : []),
      { id: "open", label: "Open the item", on, href: itemHref(item.id) },
    ];
  });

  publish(() => [
    // The form publishes its own.
    ...(steps.onPhone && sending.routed === undefined
      ? [
          send,
          {
            id: "edit" as const,
            on,
            refusal: decision.assetsOnly
              ? "only the attachments go"
              : undefined,
            run: edit,
          },
        ]
      : after),
    {
      id: "previous",
      refusal:
        sending.around.previous === undefined
          ? "first in the queue"
          : undefined,
      run: () => leave(() => sending.walk(sending.around.previous)),
    },
    next,
    ...(sending.routed === undefined ? [discard, manual] : []),
    ...(cancel === undefined ? [] : [cancel]),
  ]);
</script>

{#if question.about === begun}
  <Discarding
    onanswer={(leaving) => void answer(leaving ? "revert" : "stay")}
  />
{/if}

<div
  in:rise
  class="flex min-h-0 w-full flex-1 flex-col wide:grid wide:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
>
  {#if !steps.onPhone}
    <!-- The item, whole, beside every step. -->
    <section
      aria-label="item"
      class="flex min-h-0 flex-col overflow-auto border-r border-rule"
    >
      <div class="px-gutter py-5">
        <!-- One line at every moment, so a route landing on it moves nothing. -->
        <div class="mb-2 flex min-h-6 min-w-0 items-baseline gap-x-4">
          <div class="flex-none">
            <span class="text-small text-muted"
              ><Stamp at={item.createdAt} inline /></span
            >
          </div>
          {#if route.summary !== undefined}
            <div class="min-w-0">
              <Routing
                summary={route.summary}
                records={sending.records.all}
                short
              />
            </div>
            {#if cancel !== undefined}
              <button
                type="button"
                class="shrink-0 underline underline-offset-[0.2em]"
                onclick={() => take(cancel)}>{sending.takeable?.offer}</button
              >
            {/if}
          {/if}
        </div>

        <AttachedPictures
          attachments={decision.attachments}
          picture="max-h-64"
        />
        <div class="max-w-prose break-words whitespace-pre-wrap">
          {decision.shownWords}
        </div>
        <AttachedLines
          attachments={decision.attachments}
          ruled={decision.shownWords !== ""}
        />
        <Unfurls text={decision.shownWords} linked />
      </div>
      <!-- Discard and Manual at the foot of the item, level with Route at
           the foot of the steps. -->
      <div class="mt-auto">
        <ActionBar label="Item">
          {#if sending.routed === undefined}
            <BarAction icon="trash" command={discard} />
            <BarAction icon="check" command={manual} />
          {/if}
        </ActionBar>
      </div>
    </section>
  {/if}

  <section aria-label="steps" class="flex min-h-0 flex-1 flex-col">
    {#if !steps.onPhone && sending.routed === undefined}
      <Form bind:this={form} {route} {stood} onsend={sendForm} />
    {:else if !steps.onPhone && sending.routed !== undefined}
      <Sent
        {route}
        routed={sending.routed}
        {after}
        {cancel}
        {next}
        ontemplate={(template) => {
          sending.routed = undefined;
          void choosing.take(template);
        }}
      />
    {:else}
      <div class="min-h-0 flex-1 overflow-auto">
        {#if sending.routed !== undefined}
          <Routed routed={sending.routed} {sending} {after} />
        {:else}
          {#key steps.step}
            <div in:rise>
              <Where {decision} {steps} {choosing} onrelease={release} />
              {#if decision.templated}
                <Questions {decision} {steps} />
              {:else}
                <How {decision} {steps} />
                <Place {decision} {steps} onrelease={release} />
              {/if}
              <Check
                {decision}
                {steps}
                {previewing}
                tags={route.tags}
                templates={route.summary?.templates ?? []}
                ontemplate={(template) => void choosing.take(template)}
                onedit={edit}
              />
            </div>
          {/key}
        {/if}
      </div>

      <div class="flex-none">
        {#if sending.routed !== undefined}
          <ActionBar label="Routed">
            {#if cancel !== undefined}
              <BarAction icon="close" label="Cancel" command={cancel} />
            {/if}
            <BarAction icon="next" command={next} />
          </ActionBar>
        {:else}
          <ActionBar label="Route">
            {#snippet say()}{#if steps.step === "check" && !decision.ready && !decision.busy}{steps.whyNot}{/if}{/snippet}
            <BarAction
              icon="back"
              label="Back"
              disabled={steps.at === 0}
              onclick={() => steps.backward()}
            />
            {#if steps.step === "check"}
              <BarAction icon="route" working={decision.busy} command={send} />
            {:else if steps.offersNext}
              <BarAction
                icon="next"
                label="Next"
                primary
                disabled={decision.held.chosen === undefined}
                onclick={() => {
                  const step = steps.step;
                  if (step?.startsWith("ask:") === true) {
                    steps.answer(step.slice(4), steps.typedHere);
                    return;
                  }
                  steps.forward();
                }}
              />
            {/if}
          </ActionBar>
        {/if}
      </div>
    {/if}
  </section>
</div>
