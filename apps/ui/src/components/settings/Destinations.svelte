<script lang="ts">
  import { untrack } from "svelte";

  import {
    saidBy,
    type Destination,
    type DestinationDescription,
    type DestinationKind,
    type DestinationProbe,
  } from "@notemap/client";

  import { goto } from "$app/navigation";
  import { page } from "$app/state";

  import LinkRow from "$components/primitives/rows/LinkRow.svelte";
  import DestinationPage from "$components/settings/Destination.svelte";
  import DestinationForm from "$components/settings/DestinationForm.svelte";
  import Section from "$components/settings/Section.svelte";
  import { byName } from "$lib/list/by-name";
  import type { Command } from "$lib/command/command";
  import { publish } from "$lib/command/stack.svelte";
  import { client } from "$lib/client/client";
  import { alarming, standingOf } from "$lib/destinations/destination-state";
  import { lookOf } from "$lib/destinations/looks";
  import { lasting } from "$lib/frame/lasting.svelte";
  import { reachable } from "$lib/client/reachable.svelte";
  import { timeOf } from "$lib/time/stamp";

  import { openHref, newHref, settingsHref } from "./href";

  const destinations = client.destinations.all;
  const pool = reachable();

  /** The daemon's answer, which a form is built from: a schema follows the accounts it holds. */
  let kinds = $state<readonly DestinationKind[]>([]);
  /** What a row is drawn by, offline included. */
  const allKinds = client.destinations.allKinds;
  /** The list, one destination on its own page, or a form: read off the address. */
  const opened = $derived(page.url.searchParams.get("open") ?? undefined);
  const editing = $derived(page.url.searchParams.has("edit"));
  const adding = $derived(page.url.searchParams.has("new"));
  const one = $derived($destinations.find((each) => each.id === opened));
  /** The one its page is drawn of, held while that page goes: what it published can still be read. */
  const drawn = lasting(() => one);

  /** A form done with gives way to what it was opened from, in its place in history. */
  function back(): void {
    void goto(
      opened === undefined || adding
        ? settingsHref("destinations")
        : openHref("destinations", opened),
      { replaceState: true },
    );
  }
  let said = $state("");

  /** Per destination rather than for the list: either question is I/O that may hang. */
  let described = $state<Record<string, DestinationDescription>>({});
  let probed = $state<Record<string, DestinationProbe>>({});
  let asking = $state<Record<string, boolean>>({});
  let reaching = $state<Record<string, boolean>>({});
  let checkedAt = $state<Record<string, string>>({});

  async function read() {
    try {
      [kinds] = await Promise.all([
        client.destinations.kinds(),
        client.destinations.load(),
      ]);
    } catch (error) {
      said = saidBy(error);
    }
  }

  // A page opened while the daemon was down has no kinds and so no form to add
  // one with; coming back is the only moment anything will ask again.
  $effect(() => {
    if (pool.yes && kinds.length === 0) void read();
  });

  async function check(one: Destination) {
    try {
      await Promise.all([describing(one), probing(one)]);
    } catch (error) {
      said = saidBy(error);
    } finally {
      checkedAt = { ...checkedAt, [one.id]: new Date().toISOString() };
    }
  }

  async function describing(one: Destination): Promise<void> {
    asking = { ...asking, [one.id]: true };
    try {
      // Read after the answer, never spread around the await: two rows asking
      // at once both spread the same record and the slower one wins.
      const answer = await client.destinations.describe(one.id);
      described = { ...described, [one.id]: answer };
    } finally {
      asking = { ...asking, [one.id]: false };
    }
  }

  /** Each destination's probe while it is out, so a second asker waits on the same one. */
  const out: Record<string, Promise<DestinationProbe> | undefined> = {};

  function probing(one: Destination): Promise<DestinationProbe> {
    const asking = out[one.id];
    if (asking !== undefined) return asking;
    reaching = { ...reaching, [one.id]: true };
    const answered = (async () => {
      try {
        const answer = await client.destinations.probe(one.id);
        probed = { ...probed, [one.id]: answer };
        checkedAt = { ...checkedAt, [one.id]: new Date().toISOString() };
        return answer;
      } finally {
        reaching = { ...reaching, [one.id]: false };
        delete out[one.id];
      }
    })();
    out[one.id] = answered;
    return answered;
  }

  /** Anything else is worth asking again when the pool comes back into reach. */
  const SETTLED: readonly DestinationProbe["kind"][] = [
    "ready",
    "rejected",
    "not-offered",
  ];

  // A disabled one is offered to nothing new, so nothing asks it anything.
  // Refusals stay quiet: a pool out of reach is already said by the chrome.
  $effect(() => {
    const yes = pool.yes;
    const held = $destinations;
    if (!yes) return;

    untrack(() => {
      for (const one of held) {
        if (one.retired === true) continue;

        if (
          asking[one.id] !== true &&
          described[one.id]?.kind !== "described"
        ) {
          void describing(one).catch(() => undefined);
        }

        const answer = probed[one.id];
        const settled = answer !== undefined && SETTLED.includes(answer.kind);
        if (reaching[one.id] !== true && !settled) {
          void probing(one).catch(() => undefined);
        }
      }
    });
  });

  const adds = $derived<Command>({
    id: "new-destination",
    href: newHref("destinations"),
    refusal: !pool.yes
      ? "The pool is out of reach."
      : kinds.length === 0
        ? "The pool has said no kinds yet."
        : undefined,
  });

  publish(() => (one === undefined && !adding ? [adds] : []));
</script>

{#if adding}
  <DestinationForm
    {kinds}
    existing={$destinations}
    disabled={!pool.yes}
    done={back}
    check={probing}
  />
{:else if one !== undefined && editing}
  <DestinationForm
    {kinds}
    existing={$destinations}
    editing={one}
    disabled={!pool.yes}
    done={back}
    check={probing}
  />
{:else if one !== undefined && drawn.current !== undefined}
  {@const shown = drawn.current}
  <DestinationPage
    one={shown}
    kind={kinds.find((each) => each.name === shown.kind)}
    described={described[shown.id]}
    probed={probed[shown.id]}
    checkedAt={checkedAt[shown.id]}
    asking={asking[shown.id] === true}
    probing={reaching[shown.id] === true}
    offline={!pool.yes}
    oncheck={() => void check(shown)}
    onretire={() =>
      shown.retired
        ? client.destinations.unretire(shown.id)
        : client.destinations.retire(shown.id)}
    ondelete={async () => {
      await client.destinations.delete(shown.id);
      await goto(settingsHref("destinations"), { replaceState: true });
    }}
  />
{:else}
  <Section name="destinations">
    <div class="flex flex-col">
      {#if !pool.yes}
        <!-- The chrome already says the pool is out of reach; this names what that
           costs here, and is not painted as an alarm. -->
        <p role="status" class="m-0 px-gutter py-3 text-small text-muted">
          The pool is out of reach. Destinations can be read but not changed.
        </p>
      {/if}

      {#if said !== ""}
        <p role="status" class="m-0 px-gutter py-3 text-danger">{said}</p>
      {/if}

      {#each byName($destinations) as each (each.id)}
        {@const standing = standingOf(
          each,
          described[each.id],
          probed[each.id],
          asking[each.id] === true || reaching[each.id] === true,
        )}
        <LinkRow
          icon={lookOf($allKinds ?? kinds, each.kind).icon}
          title={each.name}
          label={each.name}
          line={lookOf($allKinds ?? kinds, each.kind).label}
          end={pool.yes || pool.at === undefined
            ? standing.word
            : `${standing.word}, as of ${timeOf(pool.at)}`}
          endDanger={alarming(standing)}
          muted={each.retired === true}
          href={openHref("destinations", each.id)}
        />
      {/each}

      <LinkRow
        icon="plus"
        title="Add a destination"
        label="Add a destination"
        chevron={false}
        command={adds}
      />
    </div>
  </Section>
{/if}
