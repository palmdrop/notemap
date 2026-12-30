<script lang="ts">
  import { MAX_BATCH, type BatchAction, type Item } from "@notemap/client";

  import ActionBar from "$components/primitives/blocks/ActionBar.svelte";
  import BarAction from "$components/primitives/blocks/BarAction.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { selects } from "$lib/batch/selecting.svelte";
  import type { Command, Subject } from "$lib/command/command";
  import { publish } from "$lib/command/stack.svelte";

  import BatchRoute from "./BatchRoute.svelte";
  import BatchManual from "./BatchManual.svelte";
  import BatchTags from "./BatchTags.svelte";
  import { BATCH_ICONS } from "./icons";

  /**
   * What the selected rows can be given while any are selected: Discard (or
   * Undiscard where something selected is discarded), Tag, Manual and Route. The
   * head says how many, with × and All; the deeds dock at the foot on a
   * phone and sit in the head when wide.
   */
  let {
    marked,
    full = false,
    onbatch,
    onall,
    onclear,
  }: {
    marked: readonly Item[];
    /** As many as one batch takes: nothing more is selected. */
    full?: boolean;
    onbatch: (action: BatchAction) => void;
    onall: () => void;
    onclear: () => void;
  } = $props();

  const discardable = $derived(
    marked.some((item) => item.archived === undefined),
  );
  const undiscardable = $derived(
    marked.some((item) => item.archived !== undefined),
  );

  let sheet = $state<"tag" | "manual" | "route" | undefined>(undefined);

  const deeds = $derived.by((): readonly Command[] => {
    const on: Subject = { kind: "batch", items: marked };
    const offered: Command[] = [];
    if (discardable) {
      offered.push({
        id: "discard",
        on,
        alarm: true,
        run: () => onbatch({ kind: "archive" }),
      });
    }
    if (undiscardable) {
      offered.push({
        id: "undiscard",
        on,
        run: () => onbatch({ kind: "unarchive" }),
      });
    }
    offered.push(
      { id: "tag", on, run: () => void (sheet = "tag") },
      { id: "manual", on, run: () => void (sheet = "manual") },
      {
        id: "process",
        on,
        primary: true,
        run: () => void (sheet = "route"),
      },
    );
    return offered;
  });

  const all = $derived<Command>({ id: "mark-all", run: onall });

  publish(() => [...deeds, all]);

  selects(() => ({
    count: marked.length,
    full: full ? `the most one batch takes is ${String(MAX_BATCH)}` : undefined,
    all,
    clear: onclear,
    deeds,
  }));
</script>

<!-- How many and the way out are the head's; on a phone the deeds dock at
     the foot, and when wide they sit in the head beside the count. -->
{#if !width.wide}
  <div class="fixed inset-x-0 bottom-0 z-30">
    <ActionBar label="Selected">
      {#each deeds as deed (deed.id)}
        <BarAction icon={BATCH_ICONS[deed.id]} command={deed} />
      {/each}
    </ActionBar>
  </div>
{/if}

{#if sheet === "tag"}
  <BatchTags {marked} {onbatch} onclose={() => (sheet = undefined)} />
{:else if sheet === "manual"}
  <BatchManual {marked} {onbatch} onclose={() => (sheet = undefined)} />
{:else if sheet === "route"}
  <BatchRoute
    count={marked.length}
    {onbatch}
    onclose={() => (sheet = undefined)}
  />
{/if}
