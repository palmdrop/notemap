<script lang="ts">
  import { dayOf, shortDayOf, timeOf } from "$lib/time/stamp";

  /** `inline` keeps date and time on one line at every width: the index's. */
  let {
    at,
    opened,
    inline = false,
    date = "whole",
    onopen,
    marked = false,
    marking = false,
  }: {
    at: string;
    opened?: boolean;
    inline?: boolean;
    /**
     * How much of the day is drawn: `none` under a heading that already says
     * it, `short` under one that says only the month or the year.
     */
    date?: "whole" | "short" | "none";
    onopen?: (event: MouseEvent) => void;
    /** Marked for a batch: the row is tinted, and the stamp says so to a reader. */
    marked?: boolean;
    /** Rows are being marked: a marked stamp is bold and every other one is not. */
    marking?: boolean;
  } = $props();

  const state = $derived(
    marking ? (marked ? "marked" : "unmarked") : undefined,
  );
  const weight =
    "data-[marking=marked]:font-semibold data-[marking=unmarked]:font-normal";
</script>

{#snippet written()}
  {#if date === "short"}
    <!-- The day is what tells a dated row from its neighbours, so it is the
         bold one, until marking spends bold on saying what is marked. -->
    <span
      data-marking={state}
      class="flex tabular-nums {inline ? '' : 'flex-col'} {weight}"
    >
      <time
        datetime={at}
        aria-hidden="true"
        data-word={shortDayOf(at)}
        class="steady-weight whitespace-nowrap {inline || state !== undefined
          ? ''
          : 'font-semibold'}">{shortDayOf(at)}</time
      >
      <span class="sr-only">{dayOf(at)}</span>
      <span
        aria-hidden="true"
        class="w-[1ch] shrink-0 font-normal {inline ? '' : 'hidden'}"
      ></span>
      <span data-word={timeOf(at)} class="steady-weight whitespace-nowrap"
        >{timeOf(at)}</span
      >
    </span>
  {:else if date === "whole"}
    <span
      data-marking={state}
      class="flex tabular-nums {inline ? '' : 'max-wide:flex-col'} {weight}"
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
      data-marking={state}
      class="steady-weight whitespace-nowrap tabular-nums {weight}"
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
