<script lang="ts">
  import Segmented from "$components/primitives/blocks/Segmented.svelte";
  import { impliedOf } from "$lib/destinations/schema-form";

  import { FIRST_OR_LAST } from "$lib/routing/vocabulary";

  import type { Decision } from "./decision.svelte";

  /** Whether the append opens what it is filed into or closes it. */
  let { decision }: { decision: Decision } = $props();

  const held = $derived(decision.held.args[FIRST_OR_LAST] ?? "");
  const value = $derived(
    held === "first" || held === "last"
      ? held
      : decision.firstOrLast === undefined
        ? undefined
        : impliedOf(decision.firstOrLast, decision.inherited) === "first"
          ? "first"
          : "last",
  );
</script>

<Segmented
  label="first or last"
  {value}
  options={[
    { value: "first", word: "first" },
    { value: "last", word: "last" },
  ]}
  onchoose={(one) => decision.give(FIRST_OR_LAST, one)}
/>
