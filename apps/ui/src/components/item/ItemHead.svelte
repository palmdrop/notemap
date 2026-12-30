<script lang="ts">
  import { untrack } from "svelte";

  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { client } from "$lib/client/client";
  import type { CommandId } from "$lib/command/catalogue";
  import { labelOf, type Command } from "$lib/command/command";
  import { commandOf, publish } from "$lib/command/stack.svelte";
  import { take } from "$lib/command/take";
  import { titleOf, tooltip } from "$lib/command/tooltip";
  import { leave } from "$lib/frame/leaving.svelte";
  import { headingOf } from "$lib/time/heading";
  import { shortDayOf, timeOf } from "$lib/time/stamp";
  import { today } from "$lib/time/today.svelte";
  import { trail } from "$lib/frame/trail.svelte";

  import { itemHref } from "./href";
  import Morph from "./Morph.svelte";
  import { walkOf } from "./walk.svelte";

  /**
   * The item's own header: back on a phone and close when wide, its day and
   * time, where it stands in its list, Previous and Next in the morph shape,
   * and the ⋯ menu holding Edit, Copy and History.
   */
  let { id }: { id: string } = $props();

  const held = $derived(client.held(id));
  const item = $derived($held);
  const walk = walkOf(() => id);
  const at = $derived(walk.at);
  const previous = $derived(walk.previous);
  const next = $derived(walk.next);

  let menu = $state(false);
  let holder = $state<HTMLElement | null>(null);
  let opener = $state<HTMLButtonElement | null>(null);

  $effect(() => {
    void id;
    untrack(() => (menu = false));
  });

  $effect(() => {
    if (menu) holder?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
  });

  function shut(): void {
    menu = false;
    opener?.focus();
  }

  /** The menu takes the keys while it is open: Esc closes it rather than the item. */
  function keys(event: KeyboardEvent): void {
    const items = [
      ...(holder?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    if (event.key === "Escape") shut();
    else if (event.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
    else if (event.key === "ArrowUp")
      items[(at - 1 + items.length) % items.length]?.focus();
    else if (event.key === "Tab") menu = false;
    else return;
    if (event.key !== "Tab") event.preventDefault();
    event.stopPropagation();
  }

  function outside(event: PointerEvent): void {
    if (
      menu &&
      !(holder?.parentElement?.contains(event.target as Node) ?? false)
    )
      menu = false;
  }

  function back(): void {
    leave(() => trail.leave(walk.home));
  }

  function step(to: { id: string } | undefined): void {
    if (to !== undefined) leave(() => void trail.step(itemHref(to.id)));
  }

  const toPrevious = $derived<Command>({
    id: "previous",
    refusal: previous === undefined ? "the first" : undefined,
    run: () => step(previous),
  });
  const toNext = $derived<Command>({
    id: "next",
    refusal: next === undefined ? "the last" : undefined,
    run: () => step(next),
  });

  publish(() => [{ id: "back", run: back }, toPrevious, toNext]);

  const MENU = [
    ["edit", "edit"],
    ["copy", "copy"],
    ["history", "log"],
  ] as const satisfies readonly (readonly [CommandId, IconName])[];

  const offered = $derived(
    MENU.flatMap(([id, icon]) => {
      const command = commandOf(id);
      return command === undefined ? [] : [{ command, icon }];
    }),
  );

  function pick(command: Command): void {
    menu = false;
    take(command);
  }
</script>

<svelte:window onpointerdown={outside} />

<header
  class="sticky top-0 z-30 flex min-h-bar items-center gap-2 border-b border-rule bg-paper pr-1 pl-1"
>
  <button
    type="button"
    onclick={back}
    title={tooltip(width.wide ? "Close" : "Back", "back")}
    class="grid min-h-target min-w-target place-items-center"
  >
    <Icon
      name={width.wide ? "close" : "back"}
      label={width.wide ? "Close" : "Back"}
    />
  </button>
  {#if item !== undefined}
    {@const heading = headingOf(item.createdAt, today.now)}
    {@const year = new Date(item.createdAt).getFullYear()}
    <h1 class="flex min-w-0 items-baseline gap-2 truncate">
      {#if heading.span === "day"}
        <span class="font-display text-weekday lowercase">{heading.word}</span>
      {:else}
        <span class="tabular-nums"
          >{shortDayOf(item.createdAt)}{year ===
          new Date(today.now).getFullYear()
            ? ""
            : ` ${String(year)}`}</span
        >
      {/if}
      <span class="tabular-nums">{timeOf(item.createdAt)}</span>
    </h1>
  {/if}

  <div class="ml-auto flex items-center gap-2">
    {#if at !== -1}
      <span class="text-small text-muted tabular-nums"
        >{at + 1}/{walk.items.length}</span
      >
      <Morph previous={toPrevious} next={toNext} />
    {/if}

    <span class="relative">
      <button
        bind:this={opener}
        type="button"
        aria-expanded={menu}
        aria-haspopup="menu"
        onclick={() => (menu = !menu)}
        class="grid min-h-target min-w-target place-items-center"
      >
        <Icon name="more" label="More" />
      </button>
      {#if menu}
        <div
          bind:this={holder}
          role="menu"
          tabindex="-1"
          onkeydown={keys}
          class="absolute top-full right-0 z-40 min-w-44 rounded-control border border-edge bg-paper py-1"
        >
          {#each offered as { command, icon } (command.id)}
            <button
              type="button"
              role="menuitem"
              title={titleOf(command)}
              aria-disabled={command.refusal !== undefined || undefined}
              onclick={() => pick(command)}
              class="flex min-h-target w-full items-center gap-3 px-gutter text-left hover:bg-band aria-disabled:text-muted"
            >
              <Icon name={icon} class="size-5" />
              {labelOf(command)}
            </button>
          {/each}
        </div>
      {/if}
    </span>
  </div>
</header>
