<script lang="ts">
  import Open from "./Open.svelte";
  import type { Pick, Question } from "./questions.svelte";
  import type { Offer, Walk } from "./walk.svelte";

  /** A choice of a few, open: its options under one another. */
  let {
    question,
    walk,
    picks,
    held,
    pick,
  }: {
    question: Question;
    walk: Walk;
    picks: readonly Pick[];
    held: string | undefined;
    pick: (value: string) => void;
  } = $props();

  const offer = $derived<Offer>({
    rows: picks.map((one) => ({
      key: one.value,
      label: one.word,
      icon: one.value === held ? "circle-check" : "circle",
      ...(one.line === undefined ? {} : { said: one.line }),
      on: one.value === held,
      take: () => pick(one.value),
    })),
  });
</script>

<Open {question} {walk} {offer} />
