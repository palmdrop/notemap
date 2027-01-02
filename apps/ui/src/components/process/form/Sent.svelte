<script lang="ts">
  import { onMount } from "svelte";

  import type { RoutingTemplate } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import Spinner from "$components/primitives/marks/Spinner.svelte";
  import ComposerTags from "$components/routing/ComposerTags.svelte";
  import type { CommandId } from "$lib/command/catalogue";
  import { labelOf, type Command } from "$lib/command/command";
  import { reaches } from "$lib/command/dispatch";
  import { chordFor } from "$lib/command/binding.svelte";
  import { chord, writing } from "$lib/command/keys";
  import { publish, published } from "$lib/command/stack.svelte";
  import { take } from "$lib/command/take";
  import { titleOf } from "$lib/command/tooltip";

  import Preview from "../Preview.svelte";
  import type { Route } from "../route.svelte";
  import type { Routed } from "../sending.svelte";
  import Locked from "./Locked.svelte";
  import { Walk } from "./walk.svelte";

  /**
   * The form once its route is made: the answers where they stood, where the
   * route is now, and what may follow, walked as the questions were.
   */
  let {
    route,
    routed,
    after,
    cancel,
    next,
    ontemplate,
  }: {
    route: Route;
    routed: Routed;
    /** What may follow, as the page publishes it. */
    after: readonly Command[];
    cancel: Command | undefined;
    next: Command;
    ontemplate: (template: RoutingTemplate) => void;
  } = $props();

  const ICONS: Partial<Record<CommandId, IconName>> = {
    process: "route",
    "save-template": "template",
    open: "file",
  };

  const STATE = "state";
  const NEXT = "next";
  const PAIR =
    "grid min-h-9.5 w-full grid-cols-[4.75rem_minmax(0,1fr)] items-center gap-2 border px-3 text-left";

  const walk = new Walk(() => [
    { id: STATE },
    ...after.map((one) => ({ id: one.id })),
    { id: NEXT },
  ]);

  let root = $state<HTMLElement>();
  let list = $state<HTMLElement>();
  let tagging = $state<ComposerTags>();
  /** Taking the form's place moves nothing; only a person's walk scrolls. */
  let walked = false;

  // On the state, so that a second press of `⏎` does nothing by itself.
  onMount(() => {
    walk.stand(STATE);
    if (list !== undefined) list.scrollTop = route.scrolled;
  });

  function move(by: 1 | -1): void {
    walked = true;
    walk.move(by);
  }

  $effect(() => {
    void walk.steps;
    const stop = root?.querySelector<HTMLElement>(`[data-stop="${walk.at}"]`);
    const target = walk.at === NEXT ? stop?.querySelector("button") : stop;
    if (target === null || target === undefined) return;
    if (walked) target.scrollIntoView({ block: "nearest" });
    if (target !== document.activeElement) {
      target.focus({ preventScroll: true });
    }
  });

  function onfocusin({ target }: FocusEvent): void {
    if (!(target instanceof HTMLElement)) return;
    const id = target.closest<HTMLElement>("[data-stop]")?.dataset["stop"];
    if (id !== undefined && id !== walk.at) walk.stand(id);
  }

  function enter(): void {
    const command =
      walk.at === NEXT ? next : after.find((one) => one.id === walk.at);
    if (command !== undefined) take(command);
  }

  const commands = (): readonly Command[] => [
    { id: "down", run: () => move(1) },
    { id: "up", run: () => move(-1) },
    { id: "select", run: enter },
    {
      id: "tag",
      on: { kind: "capture", item: route.decision.item },
      run: () => tagging?.add(),
    },
  ];
  publish(commands);

  /** The arrows, beside the keys a person can choose. */
  function onkeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || writing(event.target)) return;
    // One a person chose for something here is that.
    if (commands().some((one) => chordFor(one.id) === chord(event))) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
      return;
    }
    const by = { ArrowDown: 1, ArrowUp: -1 }[event.key] as 1 | -1 | undefined;
    if (by === undefined || !reaches(commands, published())) return;
    event.preventDefault();
    move(by);
  }
</script>

<svelte:window {onkeydown} />

<div
  bind:this={root}
  {onfocusin}
  data-sent
  class="flex min-h-0 flex-1 flex-col"
>
  <div bind:this={list} class="min-h-0 flex-1 overflow-y-auto px-2 pt-1 pb-3">
    {#each routed.drawn.answers as answer (answer.id)}
      <Locked {...answer} />
    {/each}

    <div
      role="group"
      aria-label="tags"
      class="mt-2 grid min-h-9.5 grid-cols-[4.75rem_minmax(0,1fr)] items-baseline gap-2 border border-transparent px-3 py-1.5"
    >
      <span class="text-small" title="The item's own, on every route it takes"
        >tags</span
      >
      <ComposerTags
        bind:this={tagging}
        item={routed.record.item}
        names={route.tags}
        templates={route.summary?.templates ?? []}
        {ontemplate}
      />
    </div>
    <Locked id="words" label="words" {...routed.drawn.words} />

    {#if routed.drawn.written !== undefined}
      <div class="mt-3 border border-transparent">
        <Preview title="What will be written" {...routed.drawn.written} />
      </div>
    {/if}

    {#if route.sending.state !== undefined}
      {@const { tone, said } = route.sending.state}
      <div
        data-stop={STATE}
        tabindex="-1"
        role="status"
        class="sticky bottom-0 z-1 mt-3 bg-paper {PAIR} outline-none {walk.at ===
        STATE
          ? 'border-ink'
          : 'border-transparent'}"
      >
        <span class="text-small">state</span>
        <span
          class="flex min-w-0 items-center gap-2 py-1.5 wrap-anywhere {tone ===
          'danger'
            ? 'text-danger'
            : ''}"
        >
          {#if tone === "under"}<Spinner />{:else if tone === "good"}<Icon
              name="check"
              class="size-5"
            />{/if}
          {said}
        </span>
      </div>
    {/if}

    {#each after as command, index (command.id)}
      {@const icon = ICONS[command.id]}
      {@const name = labelOf(command)}
      <button
        type="button"
        data-stop={command.id}
        title={titleOf(command, name)}
        aria-label={name}
        onclick={() => take(command)}
        class="{PAIR} outline-none hover:bg-hover {walk.at === command.id
          ? 'border-ink'
          : 'border-transparent'}"
      >
        <span class="text-small">{index === 0 ? "and then" : ""}</span>
        <span class="flex items-center gap-2 py-1.5">
          {#if icon !== undefined}<Icon name={icon} class="size-5" />{/if}
          {name}
        </span>
      </button>
    {/each}
  </div>

  <div class="flex-none">
    <ActionBar label="Routed">
      {#if cancel !== undefined}
        <BarAction icon="close" label="Cancel" command={cancel} />
      {/if}
      <div class="contents" data-stop={NEXT}>
        <BarAction icon="next" command={next} stood={walk.at === NEXT} />
      </div>
    </ActionBar>
  </div>
</div>
