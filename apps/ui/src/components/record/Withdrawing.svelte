<script lang="ts">
  import { untrack } from "svelte";

  import type { Presence, RoutingRecord } from "@notemap/client";

  import Asking from "$components/primitives/marks/Asking.svelte";
  import Dialog from "$components/primitives/sheets/Dialog.svelte";
  import { client } from "$lib/client/client";
  import { nameOf } from "$lib/destinations/destinations";
  import { lookOf } from "$lib/destinations/looks";
  import { askingToWithdraw } from "$lib/routing/presence";

  /**
   * What withdrawing a record asks, wherever it is taken: the destination is
   * asked first, so the question can say what it found.
   */
  let {
    record,
    onanswer,
  }: { record: RoutingRecord; onanswer: (yes: boolean) => void } = $props();

  const destinations = client.destinations.all;
  const kinds = client.destinations.allKinds;

  const target = $derived(
    record.target.kind === "destination" ? record.target : undefined,
  );
  const look = $derived(
    lookOf(
      $kinds,
      $destinations.find((one) => one.id === target?.destination)?.kind,
    ),
  );

  let looking = $state(true);
  let presence = $state<Presence | undefined>(undefined);

  // One that could not be said is said by asking plainly.
  void client.routing
    .presence(untrack(() => record.id))
    .then((found) => (presence = found))
    .catch(() => undefined)
    .finally(() => (looking = false));
</script>

<Dialog
  title="Withdraw this record?"
  ways={[
    { label: "Keep", value: false },
    { label: "Withdraw", value: true, kind: "danger" },
  ]}
  onanswer={(yes) => onanswer(yes === true)}
>
  {#if looking}
    <Asking
      subject={target === undefined ? "by hand" : nameOf(target.destination)}
    />
  {:else}
    <p class="m-0">{askingToWithdraw(presence, look, record.pointer)}</p>
  {/if}
</Dialog>
