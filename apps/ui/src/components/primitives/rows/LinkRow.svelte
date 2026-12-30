<script lang="ts">
  import type { Snippet } from "svelte";

  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import type { Command } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { folderCut } from "$lib/routing/cut";

  /**
   * A row that goes somewhere or does one thing: an icon, a name with a line
   * under it, a state at the right, and a chevron where it leads on. `danger`
   * is a destructive way, red, in a band of its own. Given a `command` it is
   * drawn from it, why it cannot be taken in its line's place, unless it is
   * already held as `disabled`.
   */
  let {
    icon,
    title,
    line,
    end,
    endDanger = false,
    danger: alarm,
    muted = false,
    chevron = true,
    disabled = false,
    command,
    href: address,
    onclick,
    badge,
    aside,
    label,
    lineDanger = false,
    path,
    hit = false,
    why: reason,
  }: {
    icon?: IconName;
    title: string;
    line?: string;
    end?: string;
    endDanger?: boolean;
    danger?: boolean;
    muted?: boolean;
    chevron?: boolean;
    disabled?: boolean;
    command?: Command;
    href?: string;
    onclick?: () => void;
    badge?: Snippet;
    /** Drawn at the right, before the state: a trigger tag. */
    aside?: Snippet;
    /** The row's name for a reader that does not read its line and state. */
    label?: string;
    /** The line says something wrong. */
    lineDanger?: boolean;
    /**
     * Where the line starts with a place: the line is kept to one row by
     * cutting that place's folders, and the rest of it is kept whole.
     */
    path?: string;
    /** The one the list points at: what a typed line narrowed to, or the answer already given. */
    hit?: boolean;
    /** Why it cannot be taken, said in its line's place. */
    why?: string;
  } = $props();

  const danger = $derived(alarm ?? command?.alarm ?? false);
  const why = $derived(reason ?? (disabled ? undefined : command?.refusal));
  const href = $derived(
    address ??
      (command !== undefined && "href" in command ? command.href : undefined),
  );

  function press(): void {
    if (onclick !== undefined) onclick();
    else if (command !== undefined) take(command);
  }

  const look = $derived(
    `group/link grid min-h-bar w-full items-center gap-3 border-b border-rule px-gutter py-2.5 text-left no-underline active:bg-off-down disabled:text-muted ${
      icon === undefined
        ? "grid-cols-[minmax(0,1fr)_auto]"
        : "grid-cols-[var(--spacing-icon)_minmax(0,1fr)_auto]"
    }`,
  );
</script>

{#snippet inside()}
  {#if icon !== undefined}
    <Icon
      name={icon}
      class="size-icon {danger && why === undefined
        ? 'text-danger'
        : muted || why !== undefined
          ? 'text-muted'
          : ''}"
    />
  {/if}
  <span class="min-w-0">
    <span
      class="flex flex-wrap items-center gap-2 wrap-anywhere group-data-hit/link:font-semibold {danger &&
      why === undefined
        ? 'text-danger'
        : muted
          ? 'text-muted'
          : ''}"
    >
      {title}
      {#if badge !== undefined}{@render badge()}{/if}
    </span>
    {#if why === undefined && line !== undefined && path !== undefined && line.startsWith(path)}
      {@const cut = folderCut(path)}
      <small
        title={line}
        class="flex min-w-0 text-small whitespace-pre {lineDanger
          ? 'text-danger'
          : 'text-muted'}"
        ><span class="min-w-0 truncate">{cut.head}</span><span
          class="max-w-full flex-none truncate"
          >{cut.end}{line.slice(path.length)}</span
        ></small
      >
    {:else if (why ?? line) !== undefined}
      <small
        class="block text-small wrap-anywhere {lineDanger && why === undefined
          ? 'text-danger'
          : 'text-muted'}">{why ?? line}</small
      >
    {/if}
  </span>
  <span class="flex items-center gap-2">
    {#if aside !== undefined}{@render aside()}{/if}
    {#if end !== undefined}
      <span class="text-small {endDanger ? 'text-danger' : 'text-muted'}"
        >{end}</span
      >
    {/if}
    {#if chevron}
      <Icon name="chevron" class="size-5 text-muted" />
    {/if}
  </span>
{/snippet}

{#if href !== undefined && !disabled && why === undefined}
  <a
    {href}
    aria-label={label}
    data-hit={hit ? "" : undefined}
    class="{look} text-ink">{@render inside()}</a
  >
{:else}
  <button
    type="button"
    disabled={disabled || why !== undefined}
    aria-label={label}
    title={why}
    onclick={press}
    data-hit={hit ? "" : undefined}
    class={look}
  >
    {@render inside()}
  </button>
{/if}
