<script lang="ts">
  import { tick } from "svelte";

  import { saidBy, type KeyChange } from "@notemap/client";

  import Band from "$components/primitives/blocks/Band.svelte";
  import Box from "$components/primitives/blocks/Box.svelte";
  import Dialog from "$components/primitives/sheets/Dialog.svelte";
  import Section from "$components/settings/Section.svelte";
  import { client } from "$lib/client/client";
  import { reachable } from "$lib/client/reachable.svelte";
  import {
    chordFor,
    chosenUnder,
    clashes,
    KEYS,
  } from "$lib/command/binding.svelte";
  import {
    CATALOGUE,
    COMMAND_IDS,
    nameOf,
    type CommandId,
  } from "$lib/command/catalogue";
  import type { Command } from "$lib/command/command";
  import { chord, spoken } from "$lib/command/keys";
  import { pressed } from "$lib/command/pressed";
  import { publish } from "$lib/command/stack.svelte";

  import { belongingTo, type Doing } from "./doing";
  import KeyRow from "./KeyRow.svelte";
  import { keySections } from "./sections";

  /**
   * Every command there is and its key, each of which can be another, none, or
   * its default again. The pool keeps what was changed, so nothing here changes
   * a key before it has answered.
   */
  const settings = client.settings.all;
  const pool = reachable();

  let typed = $state("");
  let current = $state<{ id: CommandId; doing: Doing } | undefined>(undefined);
  /** The command whose key is being changed, or all of them, while the pool is asked. */
  let changing = $state<CommandId | "all" | undefined>(undefined);
  let confirming = $state(false);
  /** Why the keys could not be read, or changed, and for which command. */
  let failed = $state<{ of: CommandId | "all"; why: string } | undefined>(
    undefined,
  );
  /** What was just changed, for a reader that does not see the row redrawn. */
  let told = $state("");
  let list = $state<HTMLElement>();
  let line = $state<HTMLInputElement>();

  const held = $derived(
    !pool.yes || $settings === undefined || changing !== undefined,
  );
  const sections = $derived(keySections(typed));
  const changed = $derived(
    COMMAND_IDS.filter((id) => chosenUnder(id).length > 0),
  );

  const announced = $derived.by(() => {
    if (current?.doing.kind !== "waiting") return told;
    return (
      current.doing.why ?? `Press a key for ${nameOf(current.id)}. Esc cancels.`
    );
  });

  async function read(): Promise<void> {
    failed = undefined;
    try {
      await client.settings.load();
    } catch (error) {
      failed = { of: "all", why: saidBy(error) };
    }
  }

  $effect(() => {
    if (pool.yes) void read();
  });

  /** What makes a command's key this one. Its default is the pool holding nothing for it. */
  function changesTo(
    id: CommandId,
    key: string | undefined,
  ): readonly KeyChange[] {
    return key === CATALOGUE[id].chord
      ? chosenUnder(id).map((command) => ({ command, reset: true }))
      : [{ command: id, key: key ?? null }];
  }

  /** One after another, stopping at the first the pool does not take, and answering why. */
  async function send(
    changes: readonly KeyChange[],
    of: CommandId | "all",
    done: string,
  ): Promise<string | undefined> {
    changing = of;
    failed = undefined;
    told = "";
    try {
      for (const change of changes) await client.settings.change(KEYS, change);
      told = done;
      return undefined;
    } catch (error) {
      const why = saidBy(error);
      failed = { of, why };
      return why;
    } finally {
      changing = undefined;
    }
  }

  const rowOf = (id: CommandId): HTMLElement | null | undefined =>
    list?.querySelector<HTMLElement>(`[data-command="${id}"]`);

  /** Back on the row, where what had the focus has gone from it. */
  async function returnTo(id: CommandId): Promise<void> {
    await tick();
    const at = document.activeElement;
    const row = rowOf(id);
    if (at !== null && at !== document.body && row?.contains(at) !== true) {
      return;
    }
    (row?.querySelector<HTMLElement>("[data-key]") ?? line)?.focus();
  }

  /** Gives a command a key, taking it from those named first, once it has it. */
  async function give(
    id: CommandId,
    key: string | undefined,
    from: readonly CommandId[] = [],
  ): Promise<void> {
    current = undefined;
    const has = key === undefined ? "has no key" : `is now ${spoken(key)}`;
    const lost =
      from.length === 0
        ? ""
        : ` ${from.map(nameOf).join(" and ")} ${from.length === 1 ? "has" : "have"} no key.`;
    const why = await send(
      [
        ...changesTo(id, key),
        ...from.flatMap((other) => changesTo(other, undefined)),
      ],
      id,
      `${nameOf(id)} ${has}.${lost}`,
    );
    // It has the key by now, and only the taking stopped.
    if (why !== undefined && key !== undefined && chordFor(id) === key) {
      const kept = from.filter((other) => chordFor(other) === key);
      if (kept.length > 0) {
        failed = {
          of: id,
          why: `${nameOf(id)} ${has}, but ${kept.map(nameOf).join(" and ")} still ${kept.length === 1 ? "has" : "have"} it too: ${why}`,
        };
      }
    }
    await returnTo(id);
  }

  /** Asks first where the key is another command's. */
  function choose(id: CommandId, key: string): void {
    const others = clashes(key, id);
    if (others.length > 0) {
      current = { id, doing: { kind: "asking", chord: key, others } };
    } else {
      void give(id, key);
    }
  }

  function reset(id: CommandId): void {
    const { chord: byDefault } = CATALOGUE[id];
    if (byDefault === undefined) void give(id, undefined);
    else choose(id, byDefault);
  }

  function answer(id: CommandId, said: "take" | "share" | "cancel"): void {
    if (current?.doing.kind !== "asking") return;
    const { chord: key, others } = current.doing;
    if (said === "cancel") {
      current = undefined;
      void returnTo(id);
    } else {
      void give(id, key, said === "take" ? others : []);
    }
  }

  /** The press a row waits for, before anything else on the page has it. */
  function onkeydowncapture(event: KeyboardEvent): void {
    if (current?.doing.kind !== "waiting") return;
    const { id } = current;
    if (event.key === "Tab") {
      current = undefined;
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    // The key that pressed the row, still down.
    if (event.repeat) return;
    if (chord(event) === "escape") {
      current = undefined;
      return;
    }

    const found = pressed(event);
    if (found.kind === "refused") {
      current = { id, doing: { kind: "waiting", why: found.why } };
    } else if (found.kind === "key") {
      const own = found.chord === chordFor(id);
      // Its own key, shared, is asked about again: the way to take it whole.
      if (held || (own && clashes(found.chord, id).length === 0))
        current = undefined;
      else choose(id, found.chord);
    }
  }

  const resets = $derived<Command>({
    id: "reset-keys",
    label: "Reset all",
    refusal: !pool.yes
      ? "The pool is out of reach."
      : held
        ? "Being changed."
        : changed.length === 0
          ? "No key has been changed."
          : undefined,
    run: () => {
      current = undefined;
      confirming = true;
    },
  });

  publish(() => [resets]);

  function resetAll(): void {
    void send(
      changed.flatMap((id) => changesTo(id, CATALOGUE[id].chord)),
      "all",
      "Every key is its default.",
    );
  }
</script>

<svelte:window {onkeydowncapture} />

{#if confirming}
  <Dialog
    title="Reset all keys?"
    ways={[
      { label: "Keep", value: false },
      { label: "Reset", value: true, kind: "danger" },
    ]}
    onanswer={(yes) => {
      confirming = false;
      if (yes === true) resetAll();
    }}
  >
    <p class="m-0">
      {changed.length === 1
        ? `${belongingTo(changed)} key goes`
        : `The keys of ${String(changed.length)} commands go`} back to the default,
      on every device.
    </p>
  </Dialog>
{/if}

<Section name="keys">
  {#if !pool.yes}
    <p role="status" class="m-0 px-gutter py-3 text-small text-muted">
      The pool is out of reach. Keys can be read but not changed.
    </p>
  {/if}

  <p class="m-0 px-gutter pt-3 text-small text-muted">
    Kept by the pool, for every device. Press a command to give it another key.
  </p>
  <div class="flex items-center gap-3 px-gutter py-3">
    <input
      bind:this={line}
      bind:value={typed}
      type="search"
      aria-label="Find a command"
      placeholder="Find by name or key"
      autocapitalize="off"
      autocomplete="off"
      spellcheck="false"
      class="min-h-11 w-full min-w-0 rounded-control border border-edge bg-paper px-3 outline-none focus:border-ink wide:min-h-9"
    />
    <Box command={resets} working={changing === "all"} />
  </div>

  {#if failed?.of === "all"}
    <p role="status" class="m-0 px-gutter py-3 text-danger">{failed.why}</p>
  {/if}
  <p role="status" class="sr-only">{announced}</p>

  <div bind:this={list}>
    {#each sections as section (section.heading)}
      <Band level={3}>{section.heading}</Band>
      <ul class="m-0 list-none p-0">
        {#each section.ids as id (id)}
          <KeyRow
            {id}
            {held}
            doing={current?.id === id ? current.doing : undefined}
            working={changing === id}
            failure={failed?.of === id ? failed.why : undefined}
            onwait={() => {
              told = "";
              current = { id, doing: { kind: "waiting" } };
            }}
            onleave={() => (current = undefined)}
            onanswer={(answered) => answer(id, answered)}
            onclear={() => void give(id, undefined)}
            onreset={() => reset(id)}
          />
        {/each}
      </ul>
    {:else}
      <p class="m-0 px-gutter py-3 text-muted">Nothing matches.</p>
    {/each}
  </div>
</Section>
