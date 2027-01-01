<script lang="ts">
  import { untrack } from "svelte";

  import { nameOf } from "$lib/destinations/destinations";
  import type { Field } from "$lib/destinations/schema-form";
  import { makingOf } from "$lib/routing/forecast";
  import { Levels } from "$lib/routing/levels.svelte";
  import { ghostFor, levelAt, marked, parsePath } from "$lib/routing/path-line";

  import type { Decision } from "../decision.svelte";
  import Open from "./Open.svelte";
  import { above, folderRows, noteRows } from "./places";
  import type { Question } from "./questions.svelte";
  import type { Offer, Walk } from "./walk.svelte";

  /** A place, open: one folder of the destination at a time, under the path typed. */
  let {
    question,
    walk,
    decision,
    field,
    named,
    destination,
    capability,
  }: {
    question: Question;
    walk: Walk;
    decision: Decision;
    field: Field;
    /** Whether the top left blank is no answer. */
    named: boolean;
    destination: string;
    capability: string;
  } = $props();

  const levels = new Levels(
    () => ({ destination, capability, field: field.name }),
    () => walk.typed,
  );

  const notes = $derived(field.path === true);
  const refusal = $derived(levels.all[0]?.refusal);

  function answer(path: string): void {
    const gone = decision.answer(field.name, path);
    walk.forget((id) => gone.includes(id));
  }

  // A place the template filled in is routed to as it stands, without being taken.
  $effect(() => {
    if (!named || walk.typed !== decision.held.args[field.name]) return;
    const making = makingOf(levels.all, decision.folder);
    if (making !== undefined)
      untrack(() => decision.found(making.length === 0));
  });

  function up(): boolean {
    const left = walk.typed;
    const to = above(left);
    if (to === undefined) return false;
    walk.type(to, left);
    return true;
  }

  const rows = $derived.by(() => {
    const asked = {
      levels: levels.all,
      typed: walk.typed,
      held: decision.held.args[field.name],
      named,
      into: (folder: string) => walk.type(folder),
    };
    if (!notes) {
      return folderRows({
        ...asked,
        top: question.unset,
        take: (path, makes) => {
          answer(path);
          decision.foresee(undefined, makes);
        },
      });
    }
    return noteRows({
      ...asked,
      said: decision.spoken,
      take: ({ path, word, makes }) => {
        answer(path);
        decision.foresee(word, makes ?? false);
      },
    });
  });

  const offer = $derived<Offer>({
    rows,
    up,
    asking:
      refusal === undefined &&
      levelAt(levels.all, parsePath(walk.typed)) === undefined
        ? nameOf(destination)
        : undefined,
    refusal:
      refusal === undefined
        ? undefined
        : {
            lead: refusal,
            rest: refusal === "unreachable" ? "best effort" : undefined,
            why: levels.all[0]?.why,
          },
    truncated: levelAt(levels.all, parsePath(walk.typed))?.truncated,
    ghost: notes
      ? ghostFor(walk.typed, marked(decision.held.places, levels.all))
      : undefined,
  });
</script>

<Open {question} {walk} {offer} />
