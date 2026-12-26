<script lang="ts">
  import { onDestroy, untrack } from "svelte";

  import {
    saidBy,
    type Destination,
    type DestinationKind,
    type DestinationProbe,
  } from "@notemap/client";

  import Band from "$components/primitives/blocks/Band.svelte";
  import Dialog from "$components/primitives/sheets/Dialog.svelte";
  import Segmented from "$components/primitives/blocks/Segmented.svelte";
  import { client } from "$lib/client/client";
  import { headed } from "$lib/frame/heading.svelte";
  import { trailTo } from "./href";
  import { lookOf } from "$lib/destinations/looks";
  import { isFamiliarRoot } from "$lib/destinations/roots";
  import FormBar from "./form/FormBar.svelte";
  import Guard from "./form/Guard.svelte";
  import SchemaField from "./form/SchemaField.svelte";
  import {
    effectiveOf,
    fieldsOf,
    offered as meaningful,
    typedFrom,
    valuesFrom,
  } from "$lib/destinations/schema-form";
  import { labelFor } from "$lib/routing/vocabulary";

  let {
    kinds,
    existing,
    editing,
    disabled,
    done,
    check,
  }: {
    kinds: readonly DestinationKind[];
    /** What a root is checked against — every destination the pool already holds. */
    existing: readonly Destination[];
    editing?: Destination;
    disabled: boolean;
    done: () => void;
    /** Whether a destination is really there, asked of each save. */
    check: (one: Destination) => Promise<DestinationProbe>;
  } = $props();

  // Where the form starts, not what it holds: nothing changes under a typist.
  let name = $state(untrack(() => editing?.name ?? ""));
  let typed = $state(untrack(() => typedFrom(editing?.settings)));
  let said = $state("");
  let busy = $state(false);
  /** Saved, then refused by its own check: what it said, until the person answers. */
  let refused = $state<{ name: string; detail: string } | undefined>(undefined);
  /** A new destination once its first save made it: saving again changes it. */
  let made = $state<Destination | undefined>(undefined);
  const saving = $derived(editing ?? made);

  let chosen = $derived(editing?.kind ?? kinds[0]?.name);

  const declared = $derived(
    fieldsOf(kinds.find((one) => one.name === chosen)?.settingsSchema),
  );

  /** Only the settings that mean something given the others; what a hidden one held is not sent. */
  const fields = $derived(
    declared.filter((one) => meaningful(one, effectiveOf(declared, typed))),
  );

  // "root" rather than every field a kind might offer: it is the one shape a
  // typo turns into somewhere else entirely, which nothing else here is.
  const typedRoot = $derived(
    fields.some((field) => field.name === "root")
      ? (typed["root"] ?? "")
      : undefined,
  );

  const knownRoots = $derived(
    existing
      .filter((one) => one.kind === chosen)
      .map((one) => one.settings["root"])
      .filter((root): root is string => typeof root === "string"),
  );

  // A check against a mistake, not a permission: it authenticates nobody,
  // since whoever can create a destination over `/v1` can already write the
  // same root there directly. Submitting is what confirms it — the warning
  // and the button's own wording are what make that a choice rather than an
  // accident.
  const unfamiliarRoot = $derived(
    typedRoot !== undefined &&
      typedRoot.trim() !== "" &&
      !isFamiliarRoot(typedRoot, knownRoots),
  );

  /** Why it cannot be saved yet, said over Save rather than leaving it dead. */
  const missing = $derived.by(() => {
    if (name.trim() === "") return "Name it to save.";
    if (chosen === undefined) return "Pick a kind to save.";
    const empty = fields.find(
      (field) =>
        field.required &&
        field.preset === undefined &&
        (typed[field.name] ?? "").trim() === "",
    );
    if (disabled) return "The pool is out of reach.";
    return empty === undefined
      ? undefined
      : `Fill in ${labelFor(empty)} to save.`;
  });

  let started = untrack(() => JSON.stringify([name, typed]));
  /** Left while a save or its check was out: what answers late leads nowhere. */
  let gone = false;
  onDestroy(() => (gone = true));
  let saved = false;
  const changed = (): boolean =>
    !saved && JSON.stringify([name, typed]) !== started;

  headed(() => ({
    title: saving === undefined ? "new destination" : "edit destination",
    trail: trailTo("destinations", saving),
    out: { icon: "close", label: "Cancel", run: done },
  }));

  async function submit(event?: SubmitEvent) {
    event?.preventDefault();
    if (chosen === undefined || missing !== undefined || busy) return;

    busy = true;
    said = "";
    try {
      const settings = valuesFrom(fields, typed);
      const one =
        saving === undefined
          ? await client.destinations.create({ name, kind: chosen, settings })
          : await client.destinations.update(saving.id, { name, settings });
      if (saving === undefined) made = one;
      started = JSON.stringify([name, typed]);
      const answer = gone ? undefined : await checked(one);
      if (gone) return;
      if (answer?.kind === "rejected") {
        refused = { name: one.name, detail: answer.detail };
        return;
      }
      saved = true;
      done();
    } catch (error) {
      said = saidBy(error);
    } finally {
      busy = false;
    }
  }

  /** What the destination's own check says of it, or nothing where it could not be asked. */
  async function checked(
    one: Destination,
  ): Promise<DestinationProbe | undefined> {
    try {
      return await check(one);
    } catch {
      return undefined;
    }
  }
</script>

{#if refused !== undefined}
  {@const about = refused}
  <Dialog
    title="{about.name} is misconfigured"
    ways={[
      { label: "Change it", value: false },
      { label: "Keep it", value: true, kind: "primary" },
    ]}
    onanswer={(keep) => {
      refused = undefined;
      if (keep === true) {
        saved = true;
        done();
      }
    }}
  >
    <p class="m-0">{about.detail}</p>
    <p class="mt-2 mb-0 text-muted">
      It is saved, and can be routed to. Deliveries to it fail until this is put
      right.
    </p>
  </Dialog>
{/if}

<Guard about={saving?.name ?? "a new destination"} {changed} />

<form onsubmit={submit} data-settings>
  <Band>destination</Band>
  <label class="block border-b border-rule px-gutter py-3">
    <span class="mb-1.5 block text-small">name</span>
    <input
      bind:value={name}
      aria-label="name"
      required
      placeholder="what it is called when routing"
      class="min-h-11 w-full rounded-control border border-edge bg-paper px-3 outline-none focus:border-ink"
    />
  </label>

  <div class="border-b border-rule px-gutter py-3">
    <span class="mb-1.5 block text-small">kind</span>
    {#if saving === undefined}
      <Segmented
        label="kind"
        value={chosen}
        options={kinds.map((one) => ({
          value: one.name,
          word: one.label,
        }))}
        onchoose={(one) => {
          chosen = one;
          typed = {};
        }}
      />
    {:else}
      <!-- Changing it would make one destination two, and a record cannot tell
           which it meant. -->
      <p class="m-0">{lookOf(kinds, saving.kind).label}</p>
      <p class="mt-1.5 mb-0 text-small text-muted">
        A kind can't change once made: a record couldn't tell which destination
        it meant.
      </p>
    {/if}
  </div>

  {#if chosen !== undefined && fields.length > 0}
    <Band>{lookOf(kinds, chosen).label}</Band>
    {#each fields as field (field.name)}
      <SchemaField
        {field}
        value={typed[field.name] ?? ""}
        onchange={(value) => (typed[field.name] = value)}
      />
    {/each}
  {/if}

  {#if unfamiliarRoot}
    <p role="status" class="m-0 px-gutter py-3">
      notemap has not used {typedRoot} before. Check it names the right place; Save
      uses it as typed.
    </p>
  {/if}

  {#if said !== ""}
    <p role="status" class="m-0 px-gutter py-3 text-danger">{said}</p>
  {/if}
</form>

<FormBar {missing} {busy} oncancel={done} onsave={() => void submit()} />
