<script lang="ts">
  import Icon from "$components/primitives/icon/Icon.svelte";
  import Walked from "$components/primitives/composer/Walked.svelte";
  import { triggerName } from "$lib/templates/trigger";

  import type { Row } from "./offer";

  let {
    id,
    rows,
    at,
    label,
    values = false,
    fires,
    onhover,
    ontake,
  }: {
    /** The set's own id, which the listbox and its marked row are named under. */
    id: string;
    rows: readonly Row[];
    /** The row marked. */
    at: number | undefined;
    label: string;
    /** The rows are a field's values rather than tags. */
    values?: boolean;
    fires?: (name: string) => string | undefined;
    onhover: (index: number) => void;
    ontake: (row: Row) => void;
  } = $props();
</script>

<div
  id="{id}-tags"
  role="listbox"
  aria-label={label}
  class="divide-y divide-rule"
>
  {#each rows as row, index (row.fresh ? `fresh:${row.label}` : row.label)}
    {@const on = at === index}
    {@const fired = values ? undefined : fires?.(row.label)}
    {#if row.apart}
      <div aria-hidden="true" class="h-2 border-b border-rule bg-band"></div>
    {/if}
    <Walked
      id={on ? `${id}-tag-${index}` : undefined}
      {on}
      onhover={() => onhover(index)}
      ontake={() => ontake(row)}
    >
      <span
        class="flex min-h-target items-center justify-between gap-3 px-gutter {on
          ? 'bg-off'
          : ''}"
      >
        {#if values}
          <span
            >{row.fresh
              ? `+ ${row.value ?? row.label}`
              : (row.value ?? row.label)}</span
          >
          <Icon name="chevron" class="size-5 flex-none" />
        {:else if fired !== undefined}
          <span aria-hidden="true" class="inline-flex items-center gap-1"
            >{#if row.fresh}+&nbsp;{/if}<Icon
              name="route"
              class="size-4"
            />{triggerName(row.label)}</span
          ><span aria-hidden="true" class="text-small text-muted">{fired}</span
          ><span class="sr-only"
            >{row.fresh ? "+ " : ""}{row.label}, routes to {fired}</span
          >
        {:else}
          <span
            >{#if row.fresh}+&nbsp;{/if}<span aria-hidden="true">#</span
            >{row.label}</span
          >{#if row.fresh}<span aria-hidden="true" class="text-small text-muted"
              >new</span
            >{/if}
        {/if}
      </span>
    </Walked>
  {/each}
</div>
