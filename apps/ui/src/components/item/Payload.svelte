<script lang="ts">
  import type { Item } from "@notemap/client";

  import Clamp from "$components/primitives/text/Clamp.svelte";
  import Figure from "$components/primitives/text/Figure.svelte";
  import Prose from "$components/primitives/text/Prose.svelte";
  import Unfurls from "$components/unfurl/Unfurls.svelte";
  import { client } from "$lib/client";

  import AttachedLines from "./AttachedLines.svelte";
  import AttachedPictures from "./AttachedPictures.svelte";

  let {
    item,
    terms = [],
    whole = false,
    linked = false,
  }: {
    item: Item;
    /** Drawn whole, never cut: the item's own view. */
    whole?: boolean;
    /** Its link previews are links, as they are not on a row. */
    linked?: boolean;
    /** The terms the surface is searched by, highlighted in the words. */
    terms?: readonly string[];
  } = $props();

  const attachments = $derived(client.attachments(item));
  const text = $derived(client.says(item));
</script>

<AttachedPictures {attachments} picture="max-h-96" />

{#if text !== "" && whole}
  <Prose {text} {terms} />
{:else if text !== ""}
  <Clamp>
    <Prose {text} {terms} />
  </Clamp>
{/if}

<AttachedLines {attachments} ruled={text !== ""} />

{#if text !== ""}
  <Unfurls {text} {linked} />
{:else if attachments.length === 0}
  <!-- Nothing this shell knows how to draw, which is said by name rather than hidden. -->
  <Figure label={item.payload.type} />
{/if}
