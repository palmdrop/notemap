<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";

  /**
   * A question that is not open: its label, and what it answers. Pressed, it
   * opens, unless there is nothing left to open.
   */
  let {
    id,
    label,
    value,
    unset = "",
    stood = false,
    onopen,
  }: {
    id: string;
    label: string;
    value: string | undefined;
    /** Said where nothing is answered. */
    unset?: string;
    /** Where the person stands. */
    stood?: boolean;
    onopen?: () => void;
  } = $props();

  const LINE =
    "grid min-h-9.5 w-full grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-control border px-3 text-left";
</script>

{#snippet answer()}
  <span class="text-small">{label}</span>
  <span class="py-1.5 wrap-anywhere {value === undefined ? 'text-muted' : ''}"
    >{value ?? unset}</span
  >
{/snippet}

{#if onopen === undefined}
  <div data-answer={id} class="{LINE} border-transparent">
    {@render answer()}
  </div>
{:else}
  <button
    type="button"
    data-stop={id}
    onclick={onopen}
    class="group {LINE} outline-none hover:bg-hover {stood
      ? 'border-ink'
      : 'border-transparent'}"
  >
    {@render answer()}
    <Icon
      name="edit"
      class="size-4 text-muted {stood ? '' : 'invisible group-hover:visible'}"
    />
  </button>
{/if}
