<script lang="ts">
  import type { Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import Box from "$components/primitives/blocks/Box.svelte";
  import type { CommandId } from "$lib/command/catalogue";
  import { labelOf, type Command } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { titleOf } from "$lib/command/tooltip";
  import { notices } from "$lib/status/notices.svelte";
  import { SAVED_AS_REVISION } from "$lib/status/said";
  import { trail } from "$lib/frame/trail.svelte";
  import { marked } from "$lib/routing/processing";

  import { itemHref } from "./href";

  import EditBar from "./EditBar.svelte";
  import type { Editing } from "./editing.svelte";

  /**
   * The item's actions: Discard, Manual and Route, docked at the foot of the
   * item's pane at every width. While editing they are
   * Attach, Cancel and Save. What a press just did is said on the line over
   * the bar, with Undo, rather than in a toast; a state that has a way back
   * keeps it in its box.
   */
  let {
    item,
    commands,
    editing,
    onundomanual,
  }: {
    item: Item;
    commands: readonly Command[];
    editing: Editing | undefined;
    /** Takes the manual mark back, where the item has one standing. */
    onundomanual?: () => void;
  } = $props();

  const by = (id: CommandId): Command | undefined =>
    commands.find((command) => command.id === id);

  const undiscard = $derived(by("undiscard"));

  const discarded = $derived(item.archived !== undefined);
  const manual = $derived(marked(item));
  /** The feed's items are sealed; routing one again is a second decision. */
  const routed = $derived(item.routing !== undefined);
  /** Manual and Discard are for work: a routed, marked or discarded item is past them. */
  const settled = $derived(discarded || routed);

  /**
   * What the decision that moved here did to the item it moved on from, while
   * the line still says it: Manual or Discard, with Undo.
   */
  const said = $derived.by(() => {
    const left = trail.left;
    const latest = notices.latest;
    return left !== undefined &&
      latest?.offer !== undefined &&
      latest.href === itemHref(left)
      ? latest
      : undefined;
  });

  /** This revision was just made from its own page, while the line still says so. */
  const revised = $derived(
    notices.latest?.what === SAVED_AS_REVISION &&
      notices.latest.href === itemHref(item.id),
  );

  const capital = (word: string): string =>
    word.charAt(0).toUpperCase() + word.slice(1);
</script>

{#snippet state()}
  {#if discarded && editing === undefined}
    <div
      class="flex items-center gap-3 border-t border-rule bg-tag px-gutter py-2"
    >
      <span class="flex-1">Discarded</span>
      {#if undiscard !== undefined}
        <Box
          icon="undo"
          title={titleOf(undiscard)}
          disabled={undiscard.refusal !== undefined}
          onclick={() => take(undiscard)}>{labelOf(undiscard)}</Box
        >
      {/if}
    </div>
  {:else if manual && editing === undefined}
    <div
      class="flex items-center gap-3 border-t border-rule bg-tag px-gutter py-2"
    >
      <span class="flex-1">Manual: processed by hand</span>
      {#if onundomanual !== undefined}
        <Box icon="undo" onclick={onundomanual}>Undo</Box>
      {/if}
    </div>
  {/if}
{/snippet}

{@render state()}

{#if editing !== undefined}
  <EditBar {item} {editing} />
{:else}
  <ActionBar label="Item">
    {#snippet say()}{#if said !== undefined}<span
          class="flex items-center gap-3 text-ink"
          ><span class="min-w-0 flex-1 truncate"
            >{capital(
              said.what,
            )}{#if (said.about ?? said.subject) !== undefined}:
              <b>{said.about ?? said.subject}</b>{/if}</span
          ><button
            type="button"
            class="underline underline-offset-[0.2em]"
            onclick={() => notices.take(said.id)}
            >{capital(said.offer?.label ?? "")}</button
          ></span
        >{:else if revised}<span role="status">{SAVED_AS_REVISION}</span
        >{/if}{/snippet}
    {#if !settled}
      <BarAction icon="trash" command={by("discard")} />
      <BarAction icon="check" command={by("manual")} />
    {/if}
    <BarAction
      icon="route"
      label={routed ? "Route again" : undefined}
      command={by("process")}
    />
  </ActionBar>
{/if}
