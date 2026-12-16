<script lang="ts">
  import { dayOf, timeOf } from "$lib/stamp";

  /** `inline` keeps date and time on one line at every width: the index's. */
  let {
    at,
    opened,
    inline = false,
    dated = true,
    onopen,
    marked = false,
    marking = false,
  }: {
    at: string;
    opened?: boolean;
    inline?: boolean;
    /** Absent under a heading that already says the day: the time alone is drawn. */
    dated?: boolean;
    onopen?: (event: MouseEvent) => void;
    /** Marked for a batch: the row is tinted, and the stamp says so to a reader. */
    marked?: boolean;
    /** Rows are being marked: a marked stamp is bold and every other one is not. */
    marking?: boolean;
  } = $props();

  const weight = $derived(marking ? (marked ? "bold" : "normal") : undefined);
  const weightClass = $derived(
    weight === undefined
      ? ""
      : weight === "bold"
        ? "font-semibold"
        : "font-normal",
  );
</script>

{#snippet written()}
  {#if dated}
    <span
      data-weight={weight}
      class="flex tabular-nums {inline
        ? ''
        : 'max-wide:flex-col'} {weightClass}"
    >
      <!-- Bold on a selected index line, which must not widen the column: each
         part holds its bold width, and the space between is a normal-weight
         `ch` rather than one that grows with the weight. -->
      <time
        datetime={at}
        data-word={dayOf(at)}
        class="steady-weight whitespace-nowrap">{dayOf(at)}</time
      >
      <span
        aria-hidden="true"
        class="w-[1ch] shrink-0 font-normal {inline ? '' : 'max-wide:hidden'}"
      ></span>
      <span data-word={timeOf(at)} class="steady-weight whitespace-nowrap"
        >{timeOf(at)}</span
      >
    </span>
  {:else}
    <!-- The heading draws the day; the stamp still says it, so a stamp read
         alone, or a link or button named by it, names the whole instant. -->
    <span class="sr-only">{dayOf(at)}</span>
    <!-- Bold on a row, where the tags under it are words too; the index keeps
         bold for the line that is selected. -->
    <time
      datetime={at}
      data-word={timeOf(at)}
      data-weight={weight}
      class="steady-weight whitespace-nowrap tabular-nums {weightClass}"
      >{timeOf(at)}</time
    >
  {/if}
{/snippet}

{#snippet drawn()}
  {@render written()}{#if marked}<span class="sr-only">, selected</span>{/if}
{/snippet}

{#if onopen === undefined}
  {@render drawn()}
{:else}
  <button
    type="button"
    onclick={onopen}
    aria-expanded={opened === true}
    data-stamp
    class="relative block text-left before:absolute before:-inset-x-2 before:-inset-y-3 before:content-[''] hover:underline focus-visible:outline-none"
  >
    {@render drawn()}
  </button>
{/if}
