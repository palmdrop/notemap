<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";
  import { bringAlongRow, unfold } from "$lib/motion/motion";
  import { triggerName } from "$lib/templates/trigger";

  let {
    name,
    fired,
    filed = false,
    fixed = false,
    pending = false,
    filtered = false,
    some,
    addable = true,
    field = false,
    onadd,
    onremove,
  }: {
    name: string;
    /** The template it applies, where it applies one. */
    fired?: string;
    /** It filed the item, and what it filed still stands. */
    filed?: boolean;
    /** Drawn as a word: it cannot be taken off here. */
    fixed?: boolean;
    /** Not on the item yet. */
    pending?: boolean;
    /** The surface is filtered by it. */
    filtered?: boolean;
    /** On only some of what the set stands for, said as how many of how many. */
    some?: string;
    addable?: boolean;
    field?: boolean;
    onadd: (name: string) => void;
    onremove: (name: string) => void;
  } = $props();

  /** A tag on a row or an item: a small box of the box grey. */
  const CHIP =
    "inline-flex min-h-6 items-center rounded-tag border border-tag-line bg-tag px-1.5 text-small text-tag-ink";

  const WAITING = "files the item once the edit is saved";

  const inert = $derived(fixed || filed);
</script>

<!-- A carried tag is marked `#`, which is how it reads as a tag beside prose
     in the same face and size; the mark is not part of its name. A trigger
     tag is the route icon and the name after `route/`: the namespace is not a
     decision. -->
{#snippet said(word: string, triggered = false)}
  <span class="inline-flex items-center {triggered ? 'gap-1' : ''}"
    >{#if triggered}<Icon name="route" class="size-3.5" />{:else}<span
        aria-hidden="true">#</span
      >{/if}<span>{word}</span></span
  >
{/snippet}

<!-- In a row too long for it, unfolding would let a new tag shrink to
     nothing and be brought into view as that. -->
<span
  class="whitespace-nowrap {field ? 'shrink-0' : ''}"
  data-marked={filtered ? "" : undefined}
  data-tag={name}
  transition:unfold={{ fade: true }}
  onintroend={(event) => {
    if (field) bringAlongRow(event.currentTarget);
  }}
>
  <span
    title={filed
      ? "filed the item — cancel the routing to take it off"
      : pending
        ? WAITING
        : undefined}
    class="{CHIP} {filtered || filed ? 'border-ink' : ''} {pending
      ? 'text-muted'
      : ''} {some === undefined ? '' : 'border-dashed bg-transparent'}"
  >
    {#if some !== undefined}
      <button
        type="button"
        aria-label="put {name} on every one, on {some} now"
        onclick={() => onadd(name)}
        class="inline-flex items-center gap-1"
        >{@render said(name)}<span class="text-muted tabular-nums">{some}</span
        ></button
      >
    {:else if fired === undefined && !pending}
      {@render said(name)}
    {:else}
      <span aria-hidden="true"
        >{@render said(
          fired === undefined ? name : triggerName(name),
          fired !== undefined,
        )}</span
      ><span class="sr-only"
        >{[
          name,
          fired === undefined ? undefined : `routes to ${fired}`,
          pending ? WAITING : undefined,
        ]
          .filter((part) => part !== undefined)
          .join(", ")}</span
      >
    {/if}
    {#if filed}
      <Icon name="lock" class="ml-1 size-3.5" />
    {:else if addable && !inert}
      <button
        type="button"
        aria-label={`remove ${name}`}
        onclick={(event) => {
          event.stopPropagation();
          onremove(name);
        }}
        class="relative -mr-1 ml-1 grid place-items-center text-muted before:absolute before:-inset-2.5 before:content-[''] hover:text-ink"
      >
        <Icon name="close" class="size-3.5" />
      </button>
    {/if}
  </span>
</span>
