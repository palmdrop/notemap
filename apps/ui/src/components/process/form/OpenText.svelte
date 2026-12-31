<script lang="ts">
  import type { Decision } from "../decision.svelte";
  import Open from "./Open.svelte";
  import type { Question } from "./questions.svelte";
  import type { Offer, Walk } from "./walk.svelte";

  /** An argument only typed, open: what is typed is the one row there is. */
  let {
    question,
    walk,
    decision,
    field,
  }: {
    question: Question;
    walk: Walk;
    decision: Decision;
    field: string;
  } = $props();

  const written = $derived(walk.typed.trim());

  function answer(value: string): void {
    const gone = decision.answer(field, value);
    walk.forget((id) => gone.includes(id));
  }

  const offer = $derived<Offer>({
    rows:
      written !== ""
        ? [
            {
              key: "typed",
              label: written,
              said: "as typed",
              take: () => answer(written),
            },
          ]
        : question.none === undefined
          ? []
          : [
              {
                key: "none",
                label: question.none,
                take: () => answer(""),
              },
            ],
  });
</script>

<Open {question} {walk} {offer} />
