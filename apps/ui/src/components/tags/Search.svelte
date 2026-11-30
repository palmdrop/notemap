<script lang="ts">
  import { untrack } from "svelte";

  import Icon from "$components/primitives/icon/Icon.svelte";

  /**
   * The words a list is searched by, typed in the header. Settled a moment after
   * the last key, so the list is read once a word is, not at every letter. The
   * first change of a run of typing pushes an entry, so going back takes the
   * words off as it takes a tag; the rest of the run replaces it. Never
   * remembered: a list opened afresh is the whole of it.
   */
  let {
    words,
    onsearch,
    placeholder = "search",
  }: {
    /** As the address holds them, which back and Clear move. */
    words: string;
    onsearch: (words: string, push: boolean) => void;
    placeholder?: string;
  } = $props();

  const SETTLES = 250;

  let typed = $state(untrack(() => words));
  let field = $state<HTMLInputElement | undefined>(undefined);
  let waiting: ReturnType<typeof setTimeout> | undefined;
  let pushed = false;

  // The address moved under the line — back, or the filters cleared — and
  // nothing typed is waiting to replace it.
  $effect(() => {
    const now = words;
    untrack(() => {
      if (waiting === undefined) typed = now;
    });
  });

  // Gone before the typing settled: the address it would have changed is another surface's now.
  $effect(() => () => clearTimeout(waiting));

  function input(): void {
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      waiting = undefined;
      onsearch(typed, !pushed);
      pushed = true;
    }, SETTLES);
  }

  export function focus(): void {
    field?.focus();
    field?.select();
  }
</script>

<!-- The browser's own clearing mark is hidden for one in the shell's ink. -->
<span class="relative flex w-full min-w-0 items-center">
  <input
    bind:this={field}
    bind:value={typed}
    oninput={input}
    onblur={() => (pushed = false)}
    type="search"
    aria-label="search"
    {placeholder}
    class="min-h-9 w-full min-w-0 rounded-control border border-edge bg-transparent pr-9 pl-3 outline-none [&::-webkit-search-cancel-button]:appearance-none"
  />
  {#if typed !== ""}
    <button
      type="button"
      aria-label="Clear the search"
      onclick={() => {
        clearTimeout(waiting);
        waiting = undefined;
        typed = "";
        onsearch("", true);
        field?.focus();
      }}
      class="absolute right-0 grid size-9 place-items-center text-muted hover:text-ink"
    >
      <Icon name="close" class="size-4" />
    </button>
  {/if}
</span>
