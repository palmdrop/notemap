<script lang="ts">
  import { onMount } from "svelte";

  import type { Item } from "@notemap/client";

  import { goto } from "$app/navigation";
  import { processHref } from "$components/item/href";
  import Sheet from "$components/primitives/sheets/Sheet.svelte";
  import Discarding from "$components/process/Discarding.svelte";
  import Form from "$components/process/form/Form.svelte";
  import type { Stood } from "$components/process/form/walk.svelte";
  import { carry, Route } from "$components/process/route.svelte";
  import { client } from "$lib/client/client";
  import { reachable } from "$lib/client/reachable.svelte";
  import {
    answer,
    beneath,
    leave,
    opened,
    question,
    type Open,
  } from "$lib/frame/leaving.svelte";
  import { aboutItem, excerptOf } from "$lib/item/excerpt";

  /** The route page's form in a box over the list, for one item. */
  let { item, onclose }: { item: Item; onclose: () => void } = $props();

  const pool = reachable();
  const route = new Route(
    () => item,
    () => item,
    () => !pool.yes,
  );

  onMount(() => route.load());

  /** Gone on with on the page, so closing loses nothing. */
  let carried = false;

  let form = $state<Form>();

  const begun: Open = {
    get about() {
      return aboutItem(item);
    },
    changed: () => route.begun && !carried,
    save: () => Promise.resolve(false),
    revert: () => undefined,
    resume: () => form?.claim(),
  };
  onMount(() => opened(begun));

  async function send(): Promise<void> {
    await route.sending.send();
    if (route.sending.routed !== undefined) onclose();
  }

  /** An edit left open under the box is asked about while the box still stands. */
  function onpage(stood: Stood): void {
    const go = (): void => {
      carry(route.hold(stood));
      carried = true;
      const href = processHref(item.id);
      onclose();
      void goto(href);
    };
    const under = beneath(begun);
    if (under === undefined) go();
    else leave(go, under);
  }
</script>

{#if question.about === begun}
  <Discarding
    onanswer={(leaving) => void answer(leaving ? "revert" : "stay")}
  />
{/if}

<Sheet
  title="route"
  wide="form"
  first={(dialog) => dialog.querySelector("input")}
  asks={(go) => leave(go, begun)}
  {onclose}
>
  <p class="m-0 truncate px-gutter pt-1 pb-2 text-muted">
    {excerptOf(client.says(item)) ?? item.payload.type}
  </p>
  {#if !pool.yes}
    <p role="status" class="m-0 px-gutter pb-2 text-muted">
      The pool is out of reach, so nothing can be routed from here until it
      answers.
    </p>
  {/if}
  <Form
    bind:this={form}
    {route}
    onsend={send}
    {onpage}
    onleave={() => leave(onclose, begun)}
  />
</Sheet>
