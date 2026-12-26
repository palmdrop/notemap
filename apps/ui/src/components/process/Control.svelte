<script lang="ts">
  import Band from "$components/primitives/blocks/Band.svelte";
  import RadioRows from "$components/primitives/blocks/RadioRows.svelte";
  import { browserFor } from "$lib/destinations/candidate-browsers";
  import {
    givenFor,
    impliedOf,
    labelOf,
    type Field,
  } from "$lib/destinations/schema-form";
  import { labelFor, lineFor, wordFor } from "$lib/routing/vocabulary";

  import { HEADING_FIELD, LINE_FIELD, type Decision } from "./decision.svelte";
  import FirstOrLast from "./FirstOrLast.svelte";

  /**
   * One argument of the place: a browser over what the destination lists, rows
   * for a long choice, or a field to type it in.
   */
  let {
    decision,
    field,
    onrelease,
    pick = (change) => change(),
  }: {
    decision: Decision;
    field: Field;
    onrelease: () => void;
    /** Makes a choice taken from the rows. */
    pick?: (change: () => void) => void;
  } = $props();

  const title = $derived(labelFor(field));
  /** The heading carries first or last beside it, where the capability asks it. */
  const beside = $derived(
    field.name === HEADING_FIELD && decision.firstOrLast !== undefined,
  );
</script>

{#if field.listable && decision.held.chosen !== undefined && decision.held.capability !== undefined}
  {@const Browser = browserFor(field)}
  <div class="flex items-start gap-2 border-b border-rule px-gutter py-3">
    <div class="min-w-0 flex-1">
      <Browser
        destination={decision.held.chosen}
        capability={decision.held.capability}
        field={field.name}
        label={title}
        placeholder={field.placeholder ??
          `${field.name === "heading" ? "Under a heading" : `Pick the ${title}`}${field.required ? "" : " (optional)"}`}
        value={decision.held.args[field.name] ?? ""}
        said={field.name === LINE_FIELD ? decision.spoken : undefined}
        given={givenFor(field, decision.held.args)}
        offeredOnly={field.offeredOnly}
        onchange={(value) => decision.give(field.name, value)}
        {onrelease}
      />
    </div>
    {#if beside}<FirstOrLast {decision} />{/if}
  </div>
{:else if field.options !== undefined}
  <!-- A long choice is rows; one left unset is drawn as what it comes out as. -->
  {@const implied =
    (decision.held.args[field.name] ?? "") === ""
      ? impliedOf(field, decision.inherited)
      : undefined}
  <Band level={3}>{title}</Band>
  <RadioRows
    label={title}
    value={(decision.held.args[field.name] ?? "") === ""
      ? implied
      : decision.held.args[field.name]}
    options={field.options.map((one) => ({
      value: one,
      word: wordFor(field.name, labelOf(field, one)),
      ...(lineFor(field.name, one) === undefined
        ? {}
        : { line: lineFor(field.name, one) }),
    }))}
    onchoose={(one) => pick(() => decision.give(field.name, one))}
  />
{:else}
  <div class="flex items-end gap-2 border-b border-rule px-gutter py-3">
    <label class="block min-w-0 flex-1">
      <span class="mb-1.5 block text-small">{title}</span>
      <input
        value={decision.held.args[field.name] ?? ""}
        oninput={(event) =>
          decision.give(field.name, event.currentTarget.value)}
        placeholder={field.required ? "required" : "optional"}
        aria-label={title}
        class="min-h-11 w-full rounded-control border border-edge bg-paper px-3 outline-none focus:border-ink"
      />
    </label>
    {#if beside}<FirstOrLast {decision} />{/if}
  </div>
{/if}
