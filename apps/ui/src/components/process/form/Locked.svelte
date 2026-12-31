<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";

  /** A question that is not open: its label, and what it answers. Pressed, it opens. */
  let {
    id,
    label,
    value,
    unset = "",
    stood,
    onopen,
  }: {
    id: string;
    label: string;
    value: string | undefined;
    /** Said where nothing is answered. */
    unset?: string;
    /** Where the person stands. */
    stood: boolean;
    onopen: () => void;
  } = $props();
</script>

<button
  type="button"
  data-stop={id}
  onclick={onopen}
  class="group grid min-h-9.5 w-full grid-cols-[4.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-control border px-3 text-left outline-none hover:bg-hover {stood
    ? 'border-ink'
    : 'border-transparent'}"
>
  <span class="text-small">{label}</span>
  <span class="py-1.5 wrap-anywhere {value === undefined ? 'text-muted' : ''}"
    >{value ?? unset}</span
  >
  <Icon
    name="edit"
    class="size-4 text-muted {stood ? '' : 'invisible group-hover:visible'}"
  />
</button>
