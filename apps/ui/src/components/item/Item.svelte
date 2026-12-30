<script lang="ts">
  import { quick } from "$lib/routing/quicking.svelte";
  import { untrack } from "svelte";
  import { SvelteSet } from "svelte/reactivity";
  import {
    saidBy,
    type ItemState,
    type ManualMark,
    type RoutingRecord,
  } from "@notemap/client";

  import Edit from "$components/item/Edit.svelte";
  import { Editing } from "$components/item/editing.svelte";
  import ItemBar from "$components/item/ItemBar.svelte";
  import Payload from "$components/item/Payload.svelte";
  import Routing from "$components/item/Routing.svelte";
  import Tags from "$components/item/Tags.svelte";
  import Windowed from "$components/item/Windowed.svelte";
  import Asking from "$components/primitives/marks/Asking.svelte";
  import Cached from "$components/primitives/marks/Cached.svelte";
  import Pending from "$components/primitives/marks/Pending.svelte";
  import Skeleton from "$components/primitives/marks/Skeleton.svelte";
  import Prose from "$components/primitives/text/Prose.svelte";
  import Withdrawing from "$components/record/Withdrawing.svelte";
  import ManualFields from "$components/quick/ManualFields.svelte";
  import { client } from "$lib/client/client";
  import type { Choice, Command } from "$lib/command/command";
  import { commandsFor, whileEditing } from "$lib/command/item";
  import { publish } from "$lib/command/stack.svelte";
  import { firings } from "$lib/routing/firings.svelte";
  import { notices } from "$lib/status/notices.svelte";
  import { cancelRouting } from "$lib/routing/firing";
  import { cancelledKey, keyFor } from "$lib/routing/routing";
  import {
    reinstateRecord,
    takingBack,
    wentHere,
    withdrawRecord,
    type TakingBack,
  } from "$lib/routing/taking-back";
  import { pending } from "$lib/client/pending.svelte";
  import { width } from "$lib/frame/breakpoint";
  import { editOnOpen } from "$lib/item/edit-on-open.svelte";
  import { framed } from "$lib/frame/framed.svelte";
  import { doubled } from "$lib/input/pick";
  import { reachable } from "$lib/client/reachable.svelte";
  import { trail } from "$lib/frame/trail.svelte";
  import { aboutItem } from "$lib/item/excerpt";
  import { manual } from "$lib/routing/quick";
  import { recordsOf } from "$lib/routing/records.svelte";
  import {
    NO_ITEM_OFFLINE,
    NO_RECORDS_OFFLINE,
    NO_SUCH_ITEM,
    SAVED_AS_REVISION,
  } from "$lib/status/said";

  import { itemHref } from "./href";
  import { walkOf } from "./walk.svelte";

  /**
   * The item read on its own: the words whole, its tags, where it went as a
   * box of rows each opening its record, and its actions in a bar. Manual and
   * Discard move on to the next item in its list, whose bar then says what was
   * done, with Undo.
   */
  let { id }: { id: string } = $props();

  const pool = reachable();
  const undrained = pending();
  const walk = walkOf(() => id);

  let read = $state<ItemState | undefined>(undefined);
  let editing = $state<Editing | undefined>(undefined);
  /** Manual open in place, where its record will be. */
  let placing = $state(false);
  let tags = $state<Tags | undefined>(undefined);

  // The read settles what is drawn and what it was drawn from; the item itself
  // is then the client's held copy, so an archive made here marks it at once.
  const held = $derived(client.held(id));
  const item = $derived($held);

  /**
   * Records this view has drawn standing. A withdrawn record is drawn only if
   * it is one of them — withdrawn while the person was here — and read again
   * later it is left out.
   */
  const standing = new SvelteSet<string>();

  // An item that was never routed has no records to read, unless one this
  // view drew has been withdrawn since.
  const records = recordsOf(
    () =>
      item !== undefined &&
      (item.routing !== undefined || untrack(() => standing.size > 0))
        ? item.id
        : undefined,
    () => pool.yes,
  );

  $effect(() => {
    for (const record of records.all) {
      if (record.withdrawnAt === undefined) standing.add(record.id);
    }
  });

  /**
   * New words saved here, and how many revisions the item had before they
   * were sent. The pool amends an item it has not sent anywhere and revises
   * one it has, which the save cannot know; whichever it answers, the page
   * follows the words. The answer is in once the outbox no longer holds the
   * item, and a revision it made is past the count.
   */
  let following = $state<
    { readonly item: string; readonly revisions: number } | undefined
  >(undefined);

  $effect(() => {
    const at = following;
    if (at === undefined || item === undefined || item.id !== at.item) return;
    if (undrained.has(at.item)) return;
    following = undefined;
    const revision = item.revisedInto[at.revisions];
    if (revision === undefined) return;
    untrack(() => {
      notices.raise({ what: SAVED_AS_REVISION, href: itemHref(revision) });
      void trail.moveOn(itemHref(revision));
    });
  });

  $effect(() => {
    const wanted = id;
    read = undefined;
    editing = undefined;
    placing = false;
    following = undefined;
    withdrawing = undefined;
    untrack(() => standing.clear());

    void (async () => {
      const answer = await client.item(wanted);
      if (wanted === id) read = answer;
    })();
  });

  /** A sealed item is edited by revising it; a discarded one is undiscarded first. */
  const mayEdit = $derived(item !== undefined && item.archived === undefined);

  function edit(): void {
    if (item !== undefined && mayEdit && editing === undefined) {
      const saving = item;
      editing = new Editing(
        item,
        () => (editing = undefined),
        () => {
          const counted = {
            item: saving.id,
            revisions: (item ?? saving).revisedInto.length,
          };
          return (sent) => {
            if (sent) following = counted;
          };
        },
      );
    }
  }

  /** On a phone the field takes the screen, its tags under it and its bar at the foot. */
  const framing = $derived(editing !== undefined && !width.wide);

  $effect(() => {
    framed.set(framing);
    return () => framed.set(false);
  });

  // An ask for an item that never arrived here is not kept for its next open.
  $effect(() => {
    const mine = id;
    return () => {
      if (editOnOpen.id === mine) editOnOpen.forget();
    };
  });

  $effect(() => {
    if (item !== undefined && editOnOpen.id === item.id) {
      untrack(() => {
        editOnOpen.take(id);
        edit();
      });
    }
  });

  /**
   * On to the next item in its list, or back to the list where it was the
   * last. Where to is settled before the decision is sent: a discard takes the
   * item off its list at once, and the list would no longer say what was next.
   */
  function moveOn(): () => void {
    const next = walk.next;
    const home = walk.home;
    const left = id;
    return () =>
      void trail.moveOn(next === undefined ? home : itemHref(next.id), {
        left,
      });
  }

  // One subject and no selection: the page is the item, so what it offers is
  // what its own bar draws, built once and published as it stands. No
  // address — this surface is where `open` would lead.
  const commands = $derived.by((): readonly Command[] => {
    if (item === undefined) return [];
    const offered = commandsFor(item, {
      revises: true,
      offline: !pool.yes,
      onprocess: () => quick.open(id),
      onedit: edit,
      tag: () => tags?.add(),
    }).map((command) => {
      if (!("run" in command)) return command;
      if (command.id === "manual") {
        // Asked where it went first: the page moves on once it is marked.
        return {
          ...command,
          run: () => quick.manualIn(id, () => (placing = true), moveOn()),
        };
      }
      if (command.id !== "discard") return command;
      return {
        ...command,
        run: async () => {
          const onward = moveOn();
          await command.run();
          onward();
        },
      };
    });
    const on = { kind: "capture", item } as const;
    const mark = marked;
    const undoing: Command[] =
      mark === undefined || item.archived !== undefined
        ? []
        : [{ id: "undo-mark", on, run: () => undoManual(mark) }];
    return [
      ...offered,
      ...undoing,
      // Out of reach the records cannot be read, so whether one can be taken
      // back is not known, only that there are some.
      {
        id: "take-back",
        on,
        refusal:
          pool.yes || (item.routing === undefined && takeable.length === 0)
            ? undefined
            : "pool out of reach",
        choices: takeable,
      },
    ];
  });

  publish(() => (editing !== undefined ? whileEditing(commands) : commands));

  const refused = $derived(
    read?.failure?.refused === true ? read.failure.said : undefined,
  );

  const drawn = $derived(
    records.all.filter(
      (record) => record.withdrawnAt === undefined || standing.has(record.id),
    ),
  );

  const flying = $derived(firings.open.filter((one) => one.item === id));
  /** Routes in their windows whose records have not been read yet. */
  const unread = $derived(
    flying.filter((firing) => !drawn.some((one) => one.id === firing.record)),
  );

  async function mark(given: ManualMark): Promise<string | undefined> {
    const onward = moveOn();
    const failed = await manual(
      id,
      given,
      item === undefined ? undefined : aboutItem(item),
    );
    if (failed !== undefined) return failed;
    placing = false;
    onward();
    return undefined;
  }

  /** The manual mark standing on the item, which its box takes back. */
  const marked = $derived(
    drawn.find(
      (record) =>
        record.target.kind === "user" && record.withdrawnAt === undefined,
    ),
  );

  async function undoManual(mark: RoutingRecord): Promise<void> {
    try {
      await client.routing.cancel(mark.id, mark.item);
      notices.settled(keyFor(mark.id));
      notices.mark(cancelledKey(mark.id));
      records.reread();
    } catch (error) {
      notices.raise({ what: saidBy(error), alarm: true });
    }
  }

  /** The record Withdraw was picked for, while it is asked. */
  let withdrawing = $state<RoutingRecord | undefined>(undefined);

  async function changing(deed: () => Promise<unknown>): Promise<void> {
    try {
      await deed();
      records.reread();
    } catch (error) {
      notices.raise({ what: saidBy(error), alarm: true });
    }
  }

  async function cancel(record: string, name: string): Promise<void> {
    await cancelRouting(record, id, name);
    records.reread();
  }

  const BACK: Record<TakingBack, string> = {
    cancel: "Cancel",
    undo: "Undo",
    withdraw: "Withdraw",
    reinstate: "Reinstate",
  };

  const destinations = client.destinations.all;
  const named = (destination: string): string =>
    $destinations.find((one) => one.id === destination)?.name ??
    "a destination";

  /** Each of the item's records with the way it allows back, and the routes whose records are not read yet. */
  const takeable = $derived.by((): readonly Choice[] => [
    ...unread
      .filter((firing) => firings.offer(firing.record) !== undefined)
      .map((firing) => ({
        key: firing.record,
        label: `${BACK.cancel} ${firing.name}`,
        ...(firing.where === undefined ? {} : { said: firing.where }),
        run: () => cancel(firing.record, firing.name),
      })),
    ...drawn.flatMap((record): Choice[] => {
      const way = takingBack(record);
      if (way === undefined) return [];
      const { name, place, note } = wentHere(record, named);
      const said = place ?? note;
      const ways: Record<TakingBack, () => void | Promise<void>> = {
        cancel: () =>
          cancel(
            record.id,
            flying.find((one) => one.record === record.id)?.name ?? name,
          ),
        undo: () => undoManual(record),
        withdraw: () => {
          withdrawing = record;
        },
        reinstate: () => changing(() => reinstateRecord(record)),
      };
      return [
        {
          key: record.id,
          label: `${BACK[way]} ${name}`,
          ...(said === undefined ? {} : { said }),
          run: ways[way],
        },
      ];
    }),
  ]);

  // A route made here is drawn on its record's line, which is read for it.
  $effect(() => {
    if (flying.length === 0) return;
    untrack(() => {
      if (unread.length > 0) records.reread();
    });
  });

  /** What the records box says instead of records, where it has none to say. */
  const aboutRecords = $derived.by(() => {
    if (item?.routing === undefined) return undefined;
    if (records.refused !== "") return { said: records.refused, alarm: true };
    if (drawn.length > 0) return undefined;
    if (!pool.yes) return { said: NO_RECORDS_OFFLINE, alarm: false };
    if (!records.settled) return { said: "", alarm: false, asking: true };
    return undefined;
  });
</script>

{#if withdrawing !== undefined}
  <Withdrawing
    record={withdrawing}
    onanswer={(yes) => {
      const record = withdrawing;
      withdrawing = undefined;
      if (yes && record !== undefined)
        void changing(() => withdrawRecord(record));
    }}
  />
{/if}

<div
  class="-mx-3.5 flex flex-col gap-4 px-gutter pt-4 pb-4 wide:-mx-8 wide:px-5 {framing
    ? 'min-h-0 flex-1 overflow-y-auto'
    : ''}"
>
  {#if item !== undefined}
    <!-- Read as a row reads: the words, its tags, then where it went. -->
    <div
      class="flex max-w-read flex-col gap-4 {framing ? 'min-h-0 flex-1' : ''}"
    >
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="flex flex-col gap-3 text-read {framing ? 'min-h-0 flex-1' : ''}"
        ondblclick={editing === undefined && mayEdit && !width.wide
          ? doubled(edit)
          : undefined}
      >
        {#if editing !== undefined}
          <Edit {editing} fills={framing} />
        {:else}
          <Payload {item} whole linked />
        {/if}
      </div>

      {#if read?.fromCache === true || undrained.has(item.id)}
        {@const since = undrained.since(item.id)}
        <p class="flex items-center gap-3 text-small text-muted">
          {#if read?.fromCache === true}<Cached inline />{/if}
          {#if since !== undefined}<Pending {since} inline />{/if}
        </p>
      {/if}

      <div class="flex flex-wrap items-center gap-1">
        <Tags
          bind:this={tags}
          {item}
          {editing}
          addable={item.archived === undefined}
          stacked={false}
        />
      </div>

      <!-- Framed for editing, the field takes this room. -->
      {#if !framing}
        <!-- A route in its window is said on its record's line; the box only
             stands in until that record has been read. -->
        {#each unread as firing (firing.record)}
          <Windowed {firing} offline={!pool.yes} />
        {/each}
        <Routing
          boxed
          summary={item.routing}
          records={drawn}
          offline={!pool.yes}
          onundone={() => records.reread()}
        />
        {#if aboutRecords !== undefined}
          {#if aboutRecords.asking === true}
            <Asking />
          {:else if aboutRecords.alarm}
            <div role="status" class="text-danger">{aboutRecords.said}</div>
          {:else}
            <div>{aboutRecords.said}</div>
          {/if}
        {/if}
        {#if placing}
          <ManualFields
            id="manual-{id}"
            inPlace
            onmark={mark}
            onclose={() => (placing = false)}
          />
        {/if}
      {/if}
    </div>
  {:else if read !== undefined}
    {#if refused !== undefined}
      <div role="status" class="text-danger">{refused}</div>
    {:else if read.failure !== undefined}
      <div>{NO_ITEM_OFFLINE}</div>
    {:else}
      <p class="text-small text-muted">gone</p>
      <Prose text={NO_SUCH_ITEM} />
    {/if}
  {:else}
    <Skeleton shape="item" />
  {/if}
</div>

<!-- Docked at the foot of the item's pane at every width; framed, the foot of the frame. -->
{#if item !== undefined}
  {#if !framing}
    <div aria-hidden="true" class="h-28"></div>
  {/if}
  <div
    class={framing
      ? "-mx-3.5 shrink-0"
      : "fixed right-0 bottom-0 left-(--pane-left,0) z-20"}
  >
    <ItemBar {item} {commands} {editing} />
  </div>
{/if}
