<script lang="ts">
  import type { Snippet } from "svelte";

  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import { labelOf, type Command } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { titleOf } from "$lib/command/tooltip";
  import Working from "$components/primitives/marks/Working.svelte";

  /**
   * An action standing alone in a page — Check again, Reclaim, Edit under a
   * preview, More options — and every button that is not in a bar or a
   * choice: a beige box. `danger` is red words in it. Given a `command` it is
   * drawn from it, as an action in a bar is.
   */
  let {
    icon,
    danger: alarm,
    disabled: held = false,
    working = false,
    title: said,
    command,
    href: address,
    onclick,
    children,
  }: {
    icon?: IconName;
    danger?: boolean;
    disabled?: boolean;
    working?: boolean;
    title?: string;
    command?: Command;
    href?: string;
    onclick?: () => void;
    /** Its words, where they are not the command's. */
    children?: Snippet;
  } = $props();

  const danger = $derived(alarm ?? command?.alarm ?? false);
  const disabled = $derived(held || command?.refusal !== undefined);
  const title = $derived(
    said ?? (command === undefined || working ? undefined : titleOf(command)),
  );
  const href = $derived(
    address ??
      (command !== undefined && "href" in command ? command.href : undefined),
  );

  function press(): void {
    if (onclick !== undefined) onclick();
    else if (command !== undefined) take(command);
  }

  const look = $derived(
    `inline-flex min-h-11 items-center wide:min-h-9 gap-1.5 rounded-control border border-off-line bg-off px-3.5 whitespace-nowrap active:bg-off-down disabled:text-muted disabled:opacity-60 ${
      danger ? "text-danger" : "text-ink"
    }`,
  );
</script>

{#snippet words()}{#if children !== undefined}{@render children()}{:else if command !== undefined}{labelOf(
      command,
    )}{/if}{/snippet}

{#if href !== undefined && !disabled}
  <a {href} {title} class={look}>
    {#if icon !== undefined}<Icon name={icon} class="size-[1.125rem]" />{/if}
    {@render words()}
  </a>
{:else}
  <button
    type="button"
    disabled={disabled || working}
    aria-busy={working || undefined}
    {title}
    onclick={press}
    class={look}
  >
    <Working {working} {icon} size="size-[1.125rem]">
      {@render words()}
    </Working>
  </button>
{/if}
