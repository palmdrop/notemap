<script lang="ts">
  import { getContext } from "svelte";

  import { SHORT } from "$components/primitives/blocks/ActionBar.svelte";
  import { chordFor } from "$lib/command/bindings";
  import { spoken } from "$lib/command/keys";
  import { width } from "$lib/breakpoint";
  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import Working from "$components/primitives/marks/Working.svelte";

  /**
   * One action in a bar. On a phone the main one is a wide filled block and
   * the others an icon over a word, with no box; in a wide toolbar each is an
   * icon beside its word. A main action that cannot be taken yet stays in its
   * place, dashed, and the bar's line says why; any other is drawn as a
   * disabled one, saying why in its title. `command` names the binding
   * a wide window shows in the tooltip.
   */
  let {
    icon,
    label,
    primary = false,
    danger = false,
    disabled = false,
    working = false,
    why,
    command,
    href,
    onclick,
    onrefused,
  }: {
    icon?: IconName;
    label: string;
    primary?: boolean;
    danger?: boolean;
    disabled?: boolean;
    working?: boolean;
    /** Why it cannot be taken: the main action is then dashed, any other greyed. */
    why?: string;
    command?: string;
    href?: string;
    onclick?: () => void;
    /** Pressed while it cannot be taken, for a page that says then what is missing. */
    onrefused?: () => void;
  } = $props();

  const held = $derived(disabled || why !== undefined);
  const head = $derived(width.wide);
  const shortBar = getContext<(() => boolean) | undefined>(SHORT);
  const short = $derived(!head && (shortBar?.() ?? false));
  const chord = $derived(command === undefined ? undefined : chordFor(command));
  const title = $derived(
    why ??
      (head && chord !== undefined ? `${label} (${spoken(chord)})` : undefined),
  );

  const look = $derived(
    primary
      ? `flex-row gap-2 rounded-control px-4 ${head ? "flex-1 max-w-48 min-h-9 ml-auto" : short ? "flex-none min-h-9 ml-auto" : "flex-1 min-h-12"} ${
          why !== undefined
            ? "border border-dashed border-off-line bg-paper text-muted"
            : "border border-ink bg-ink text-paper active:bg-muted disabled:opacity-40"
        }`
      : `rounded-control px-2.5 ${head ? "flex-row gap-1.5 min-h-9" : short ? "min-h-9 min-w-9" : "flex-col gap-1 min-h-target text-small leading-none"} ${
          danger ? "text-danger" : "text-ink"
        } ${held ? "opacity-40" : "active:bg-off-down disabled:opacity-40"}`,
  );
</script>

{#snippet drawn()}{#if icon !== undefined}<Icon
      name={icon}
      class="size-5"
    />{/if}{/snippet}

{#if href !== undefined && !held}
  <a {href} {title} class="inline-flex items-center justify-center {look}">
    {#if icon !== undefined}<Icon name={icon} class="size-5" />{/if}
    <span class={short && !primary && icon !== undefined ? "sr-only" : ""}
      >{label}</span
    >
  </a>
{:else}
  <button
    type="button"
    disabled={disabled || working}
    aria-disabled={why !== undefined ? "true" : undefined}
    aria-busy={working || undefined}
    {title}
    onclick={() => {
      if (why === undefined) onclick?.();
      else onrefused?.();
    }}
    class="inline-flex min-w-0 items-center justify-center {look}"
  >
    <Working
      {working}
      size="size-5"
      rest={icon === undefined ? undefined : drawn}
    />
    <span class={short && !primary && icon !== undefined ? "sr-only" : ""}
      >{label}</span
    >
  </button>
{/if}
