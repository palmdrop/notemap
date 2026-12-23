import { onMount } from "svelte";

import { client } from "./client";

/** The items whose work is still to send, and since when it has waited. */
export function pending() {
  let held = $state<ReadonlyMap<string, string> | undefined>(undefined);

  onMount(() => {
    const watching = client.undrained.subscribe((since) => {
      held = since;
    });

    return () => watching.unsubscribe();
  });

  return {
    has(id: string) {
      return held?.has(id) ?? false;
    },
    since(id: string): number | undefined {
      const at = held?.get(id);
      return at === undefined ? undefined : Date.parse(at);
    },
  };
}
