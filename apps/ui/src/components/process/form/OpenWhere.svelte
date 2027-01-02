<script lang="ts">
  import { search } from "@notemap/text";

  import { templateIcon, whereOf } from "$lib/destinations/looks";
  import { askedOf } from "$lib/templates/asked";

  import type { Choosing } from "../choosing.svelte";
  import type { Decision } from "../decision.svelte";
  import Open from "./Open.svelte";
  import type { Question } from "./questions.svelte";
  import { WHERE, type Offer, type Walk } from "./walk.svelte";

  /** Where it goes, open: the templates and the destinations under one line. */
  let {
    question,
    walk,
    decision,
    choosing,
    release,
  }: {
    question: Question;
    walk: Walk;
    decision: Decision;
    choosing: Choosing;
    release: () => void;
  } = $props();

  const template = $derived(decision.held.applied?.id);
  const destination = $derived(
    template === undefined ? decision.held.chosen : undefined,
  );

  /** Another one than is held starts the route over. */
  function take(id: string): void {
    if (id === template || id === destination) return;
    release();
    walk.forget((one) => one !== WHERE);
    void choosing.taken(id);
  }

  const offer = $derived<Offer>({
    rows: [
      ...search(choosing.templates, walk.typed, (one) => [one.name]).map(
        (one) => {
          const asks = askedOf(one).map((each) => each.label);
          return {
            key: one.id,
            group: "templates",
            icon: templateIcon(one, choosing.lookOf(one.destination)),
            label: one.name,
            said:
              asks.length === 0
                ? whereOf(one)
                : `${whereOf(one)}, asks ${asks.join(", ")}`,
            on: one.id === template,
            refusal: choosing.unusable[one.id],
            again: choosing.mayTryAgain(one.id),
            take: () => take(one.id),
          };
        },
      ),
      ...search(choosing.offeredDestinations, walk.typed, (one) => [
        one.name,
      ]).map((one) => {
        const look = choosing.lookOf(one.id);
        return {
          key: one.id,
          group: "destinations",
          icon: look.icon,
          label: one.name,
          said: look.label,
          on: one.id === destination,
          refusal: choosing.unusable[one.id],
          again: choosing.mayTryAgain(one.id),
          take: () => take(one.id),
        };
      }),
    ],
  });
</script>

<Open {question} {walk} {offer} />
