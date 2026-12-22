<script lang="ts">
  import { untrack } from "svelte";

  import { Refused, type Unfurl } from "@notemap/client";

  import Icon from "$components/primitives/icon/Icon.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import { revealed, slide } from "$lib/motion/motion";

  import { client } from "$lib/client/client";
  import { followable } from "$lib/item/link";
  import { unfurled, unfurledNow, type Answered } from "$lib/item/unfurls";

  /**
   * One link's block, the same height while it asks as once it has an answer,
   * so a list does not resettle under a reader as answers arrive. A link with
   * nothing to show — out of reach, not read, or saying nothing about itself —
   * folds away rather than holding four lines to say so: the link is still in
   * the capture above.
   */
  let { url, linked = false }: { url: string; linked?: boolean } = $props();

  const href = $derived(linked ? followable(url) : undefined);

  type Drawn =
    | { readonly kind: "asking" }
    | { readonly kind: "read"; readonly unfurl: Unfurl }
    | { readonly kind: "nothing" };

  function drawnOf(answer: Answered | undefined): Drawn {
    if (answer === undefined) return { kind: "asking" };
    if (
      answer === "refused" ||
      !answer.reached ||
      (answer.title === undefined &&
        answer.description === undefined &&
        answer.image === undefined)
    ) {
      return { kind: "nothing" };
    }
    return { kind: "read", unfurl: answer };
  }

  // An answer already in hand is drawn on the first paint, not a turn later.
  let drawn = $state<Drawn>(drawnOf(unfurledNow(untrack(() => url))));

  $effect(() => {
    const asking = url;
    const now = drawnOf(unfurledNow(asking));
    drawn = now;
    if (now.kind !== "asking") return;
    unfurled(asking).then(
      (unfurl) => {
        if (asking !== url) return;
        drawn = drawnOf(unfurl);
      },
      (error: unknown) => {
        if (asking !== url) return;
        if (error instanceof Refused && error.code === "unfurl-off") {
          // Turned off elsewhere since this device last read it: reading it
          // again takes every block away.
          void client.settings.load().catch(() => undefined);
        } else {
          drawn = { kind: "nothing" };
        }
      },
    );
  });

  const host = $derived.by(() => {
    try {
      return new URL(url).host;
    } catch {
      return url;
    }
  });
</script>

<!-- Every block has one shape, asking or read, a picture or none, wherever it
     is drawn: the square is always there, and the words have four lines' room
     in the block's own size, never the larger one of the item it sits in. -->
{#if drawn.kind !== "nothing"}
  <div class="pt-2" out:slide={{ fade: true }}>
    <svelte:element
      this={href === undefined ? "div" : "a"}
      {href}
      target={href === undefined ? undefined : "_blank"}
      rel={href === undefined ? undefined : "noreferrer"}
      data-unfurl={drawn.kind}
      class="flex max-w-prose gap-3 overflow-hidden rounded-control border border-tag-line bg-tag px-3 py-2.5 text-body"
    >
      <!-- A picture that fails never fades in, so the mark under it stays. -->
      <div
        data-picture
        class="relative grid aspect-square h-12 flex-none place-items-center overflow-hidden rounded-tag bg-off text-muted"
      >
        <Icon name="link" class="size-5" />
        {#if drawn.kind === "read" && drawn.unfurl.image !== undefined}
          <img
            src={drawn.unfurl.image}
            alt=""
            loading="lazy"
            referrerpolicy="no-referrer"
            {@attach revealed}
            class="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-(--duration-short) ease-fade data-loaded:opacity-100"
          />
        {/if}
      </div>
      <div
        class="h-[calc(var(--text-body)*var(--text-body--line-height)+3*var(--text-small)*var(--text-small--line-height))] min-w-0 flex-1 overflow-hidden"
      >
        {#if drawn.kind === "read"}
          {#if drawn.unfurl.title !== undefined}
            <div class="truncate font-semibold">{drawn.unfurl.title}</div>
          {/if}
          {#if drawn.unfurl.description !== undefined}
            <div class="line-clamp-2 text-small break-words">
              {drawn.unfurl.description}
            </div>
          {/if}
          <div class="truncate text-small text-muted">
            {drawn.unfurl.siteName ?? host}
          </div>
        {:else}
          <div class="truncate text-small text-muted">{host}</div>
          <Asking />
        {/if}
      </div>
    </svelte:element>
  </div>
{/if}
