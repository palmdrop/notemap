import { saidBy, type CandidateEntry } from "@notemap/client";

import { client } from "$lib/client/client";

import { recall, remember } from "./candidate-cache";
import { learn } from "./names.svelte";

/** The field asked about, and what its answer depends on. */
export type Asked = {
  readonly destination: string;
  readonly capability: string;
  readonly field: string;
  readonly scope?: string | undefined;
  readonly given?: Readonly<Record<string, string>> | undefined;
};

/**
 * What a destination lists for one field, asked again as what the answer
 * depends on changes. Called while a component is being set up, whose
 * lifetime its effect shares.
 */
export class Listing {
  entries = $state.raw<readonly CandidateEntry[]>([]);
  truncated = $state(false);
  loading = $state(false);
  refusal = $state<string | undefined>(undefined);

  constructor(asked: () => Asked) {
    // A string, so a fresh object holding the same is not asked about again.
    const key = $derived(JSON.stringify(asked()));

    // Every answer but the newest is dropped: descending and coming straight
    // back leaves two asks in flight, and without this the slower one paints
    // its entries under the crumb trail of the scope already left.
    let asking = 0;

    $effect(() => {
      const wanted = JSON.parse(key) as Asked;
      const mine = (asking += 1);
      this.refusal = undefined;

      if (Object.values(wanted.given ?? {}).some((each) => each === "")) {
        this.#holds([], false);
        this.loading = false;
        return;
      }

      // What it answered last time, drawn while it answers again. The ask still
      // goes out, so this is only ever stale for as long as the round trip —
      // which is exactly the wait it exists to fill.
      const kept = recall(wanted);
      this.loading = kept === undefined;
      if (kept !== undefined) this.#holds(kept.entries, kept.truncated);

      void (async () => {
        try {
          const answer = await client.destinations.candidates(
            wanted.destination,
            wanted,
          );
          if (mine !== asking) return;
          if (answer.kind === "answered") {
            remember(wanted, answer);
            learnt(wanted, answer.entries);
            this.#holds(answer.entries, answer.truncated);
            return;
          }
          this.#holds([], false);
          this.refusal =
            answer.kind === "not-offered"
              ? "cannot be browsed here"
              : answer.detail;
        } catch (error) {
          if (mine !== asking) return;
          // What was held is kept rather than blanked: a browse that failed is
          // not evidence the last answer was wrong, and the field is typed
          // either way.
          if (kept === undefined) this.#holds([], false);
          this.refusal = saidBy(error);
        } finally {
          if (mine === asking) this.loading = false;
        }
      })();
    });
  }

  #holds(entries: readonly CandidateEntry[], truncated: boolean): void {
    this.entries = entries;
    this.truncated = truncated;
  }
}

/**
 * Every name an answer carries, kept for the surfaces that ask nothing — a
 * template list, a routing record. Browsing once is what teaches them.
 */
function learnt(asked: Asked, entries: readonly CandidateEntry[]): void {
  const { destination, capability, field } = asked;
  for (const entry of entries) {
    for (const held of [entry.value, entry.durable]) {
      if (held === undefined) continue;
      learn(
        { destination, capability, field, value: String(held) },
        entry.label,
      );
    }
  }
}
