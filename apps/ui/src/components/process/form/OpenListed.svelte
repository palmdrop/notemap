<script lang="ts">
  import type { CandidateEntry } from "@notemap/client";

  import type { IconName } from "$components/primitives/icon/Icon.svelte";
  import { narrowed, takenAs } from "$lib/destinations/candidate-list";
  import { nameOf } from "$lib/destinations/destinations";
  import { Listing } from "$lib/destinations/listing.svelte";
  import { givenFor, type Field } from "$lib/destinations/schema-form";

  import { HEADING_FIELD, type Decision } from "../decision.svelte";
  import Open from "./Open.svelte";
  import type { Question } from "./questions.svelte";
  import type { Offer, Option, Walk } from "./walk.svelte";

  /** What the destination lists for an argument, open, with whatever is typed beside it. */
  let {
    question,
    walk,
    decision,
    field,
    destination,
    capability,
    icon,
  }: {
    question: Question;
    walk: Walk;
    decision: Decision;
    field: Field;
    destination: string;
    capability: string;
    icon: IconName;
  } = $props();

  /** The entries gone into, where some hold others. */
  let inside = $state.raw<readonly CandidateEntry[]>([]);
  const within = $derived(inside.at(-1));

  const listing = new Listing(() => ({
    destination,
    capability,
    field: field.name,
    scope: within?.scope,
    given: givenFor(field, decision.held.args),
  }));

  const headings = $derived(field.name === HEADING_FIELD);
  const held = $derived(decision.held.args[field.name] ?? "");
  const written = $derived(walk.typed.trim());

  function answer(value: string): void {
    const gone = decision.answer(field.name, value);
    walk.forget((id) => gone.includes(id));
  }

  function into(entry: CandidateEntry): void {
    inside = [...inside, entry];
    walk.type("");
  }

  function up(): boolean {
    if (walk.typed !== "") walk.type("");
    else if (within === undefined) return false;
    else {
      const left = within.scope;
      inside = inside.slice(0, -1);
      walk.type("", `in ${left ?? ""}`);
    }
    return true;
  }

  function rowOf(entry: CandidateEntry): Option {
    const label = headings ? entry.label.replace(/^#+\s+/, "") : entry.label;
    if (entry.scope !== undefined) {
      return {
        key: `in ${entry.scope}`,
        label,
        icon,
        into: () => into(entry),
      };
    }
    const value = takenAs(entry);
    return {
      key: `at ${value}`,
      label,
      icon: headings ? "#" : icon,
      on: held !== "" && held === value,
      take: () => answer(value),
    };
  }

  /** Whether a row already says what is typed. */
  const listed = $derived(
    listing.entries.some((entry) =>
      [entry.label, takenAs(entry)].some(
        (name) => name.toLowerCase() === written.toLowerCase(),
      ),
    ),
  );

  /** What it holds where no entry here is it: typed, inside another, or still to be listed. */
  const unlisted = $derived(
    held !== "" &&
      written === "" &&
      within === undefined &&
      !listing.entries.some(
        (entry) => entry.scope === undefined && takenAs(entry) === held,
      ),
  );

  const rows = $derived.by((): readonly Option[] => [
    ...(question.none !== undefined && written === "" && within === undefined
      ? [
          {
            key: "none",
            label: question.none,
            icon: headings ? ("file" as const) : icon,
            on: held === "",
            take: () => answer(""),
          },
        ]
      : []),
    ...(within?.value !== undefined && written === ""
      ? [
          {
            key: "here",
            label: within.label,
            icon,
            said: "this one",
            on: held === String(within.value),
            take: () => answer(String(within.value)),
          },
        ]
      : []),
    ...(unlisted
      ? [
          {
            key: `at ${held}`,
            label: question.value ?? held,
            icon: headings ? ("#" as const) : icon,
            on: true,
            take: () => answer(held),
          },
        ]
      : []),
    ...narrowed(listing.entries, walk.typed).map(rowOf),
    ...(written === "" || listed
      ? []
      : [
          {
            key: "typed",
            label: written,
            icon: headings ? ("#" as const) : ("plus" as const),
            said: headings ? "a new heading" : "as typed",
            on: held === written,
            take: () => answer(written),
          },
        ]),
  ]);

  const offer = $derived<Offer>({
    rows,
    up,
    asking: listing.loading ? nameOf(destination) : undefined,
    refusal:
      listing.refusal === undefined
        ? undefined
        : {
            lead: listing.refusal,
            rest:
              listing.entries.length === 0
                ? undefined
                : "showing what it said before",
          },
    truncated: listing.truncated,
  });
</script>

<Open {question} {walk} {offer} />
