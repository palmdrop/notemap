<script lang="ts">
  import { arrive } from "$lib/motion/motion";
  import type { Notice } from "$lib/status/notices.svelte";

  /**
   * The line's left when nothing is in flight: the newest notice still live,
   * cut to fit, with whatever it offers beside it as an underlined word.
   * Tapping the words opens the notices, where the rest of it is.
   */
  let {
    notice,
    ontoggle,
    ontake,
  }: {
    notice: Notice;
    ontoggle: () => void;
    ontake: (id: string) => void;
  } = $props();

  /** What it happened to, and what parts it from what happened. */
  const named = $derived(
    notice.subject !== undefined
      ? { lead: " ", said: notice.subject }
      : notice.about !== undefined
        ? { lead: ": ", said: notice.about }
        : undefined,
  );
</script>

{#key notice.id}
  <button
    type="button"
    onclick={ontoggle}
    in:arrive
    class="min-w-0 flex-1 truncate text-left {notice.alarm === true
      ? 'text-danger'
      : ''}"
  >
    <span role={notice.alarm === true ? "alert" : "status"}>
      {notice.what}{#if named !== undefined}{named.lead}<b>{named.said}</b
        >{/if}{#if notice.alarm === true && notice.why !== undefined}: {notice.why}{/if}
    </span>
  </button>
{/key}

{#if notice.offer !== undefined}
  <button
    type="button"
    class="flex-none underline underline-offset-[0.2em]"
    onclick={() => ontake(notice.id)}
  >
    {notice.offer.label.charAt(0).toUpperCase() + notice.offer.label.slice(1)}
  </button>
{/if}
