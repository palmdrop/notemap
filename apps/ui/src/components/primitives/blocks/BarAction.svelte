<script lang="ts">
  import { getContext } from "svelte";

  import { SHORT } from "$components/primitives/blocks/ActionBar.svelte";
  import { labelOf, type Command } from "$lib/command/command";
  import { take } from "$lib/command/take";
  import { titleOf } from "$lib/command/tooltip";
  import { width } from "$lib/frame/breakpoint";
  import Icon, { type IconName } from "$components/primitives/icon/Icon.svelte";
  import Working from "$components/primitives/marks/Working.svelte";

  /**
   * One action in a bar. On a phone the main one is a wide filled block and
   * the others an icon over a word, with no box; in a wide toolbar each is an
   * icon beside its word. A main action that cannot be taken yet stays in its
   * place, dashed, and the bar's line says why; any other is drawn as a
   * disabled one, saying why in its title. Given a `command` it is drawn from
   * it, its key in a wide window's tooltip; anything else given says it here
   * in other words.
   */
  let {
    icon,
    label: said,
    primary: main,
    danger: alarm,
    disabled = false,
    working = false,
    why: reason,
    waiting = false,
    stood = false,
    command,
    href: address,
    onclick,
    onrefused,
  }: {
    icon?: IconName;
    /** Its word, where no command gives one. */
    label?: string;
    primary?: boolean;
    danger?: boolean;
    disabled?: boolean;
    working?: boolean;
    /** Why it cannot be taken: the main action is then dashed, any other greyed. */
    why?: string;
    /** Dashed as for a `why`, where what it waits for is already in view. */
    waiting?: boolean;
    /** Where the keys stand, drawn whether or not it has the focus. */
    stood?: boolean;
    command?: Command;
    href?: string;
    onclick?: () => void;
    /** Pressed while it cannot be taken, for a page that says then what is missing. */
    onrefused?: () => void;
  } = $props();

  const label = $derived(
    said ?? (command === undefined ? "" : labelOf(command)),
  );
  const primary = $derived(main ?? command?.primary ?? false);
  const danger = $derived(alarm ?? command?.alarm ?? false);
  const why = $derived(reason ?? (working ? undefined : command?.refusal));
  const href = $derived(
    address ??
      (command !== undefined && "href" in command ? command.href : undefined),
  );

  function press(): void {
    if (unready) onrefused?.();
    else if (onclick !== undefined) onclick();
    else if (command !== undefined) take(command);
  }

  const unready = $derived(waiting || why !== undefined);
  const held = $derived(disabled || unready);
  const head = $derived(width.wide);
  const shortBar = getContext<(() => boolean) | undefined>(SHORT);
  const short = $derived(!head && (shortBar?.() ?? false));
  const title = $derived(
    why ??
      (head && command !== undefined ? titleOf(command, label) : undefined),
  );

  const look = $derived(
    (stood ? "outline-2 outline-offset-2 outline-ink " : "") +
      (primary
        ? `flex-row gap-2 rounded-control px-4 ${head ? "flex-1 max-w-48 min-h-9 ml-auto" : short ? "flex-none min-h-9 ml-auto" : "flex-1 min-h-12"} ${
            unready
              ? "border border-dashed border-off-line bg-paper text-muted"
              : "border border-ink bg-ink text-paper active:bg-muted disabled:opacity-40"
          }`
        : `rounded-control px-2.5 ${head ? "flex-row gap-1.5 min-h-9" : short ? "min-h-9 min-w-9" : "flex-col gap-1 min-h-target text-small leading-none"} ${
            danger ? "text-danger" : "text-ink"
          } ${held ? "opacity-40" : "active:bg-off-down disabled:opacity-40"}`),
  );
</script>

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
    aria-disabled={unready ? "true" : undefined}
    aria-busy={working || undefined}
    {title}
    onclick={press}
    class="inline-flex min-w-0 items-center justify-center {look}"
  >
    <Working {working} {icon} size="size-5">
      <span class={short && !primary && icon !== undefined ? "sr-only" : ""}
        >{label}</span
      >
    </Working>
  </button>
{/if}
