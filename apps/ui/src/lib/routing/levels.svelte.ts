import { untrack } from "svelte";

import {
  saidBy,
  type CandidateEntry,
  type DestinationCandidates,
} from "@notemap/client";

import { client } from "$lib/client/client";
import { recall, remember } from "$lib/destinations/candidate-cache";

import {
  alignedTo,
  parsePath,
  scopesAlong,
  type Level,
  type Refusal,
} from "./path-line";

/** Typing leaves a line alone this long before its levels are asked for. */
const SETTLING = 120;

/** The place a line is about. */
export type Asked = {
  readonly destination: string;
  readonly capability: string;
  readonly field: string;
};

function at(asked: Asked, scope: string) {
  return { ...asked, ...(scope === "" ? {} : { scope }) };
}

/** What one level holds, asked of the destination. */
async function levelOf(place: Asked, scope: string): Promise<Level> {
  const asked = at(place, scope);

  try {
    const answer = await client.destinations.candidates(
      asked.destination,
      asked,
    );

    if (answer.kind === "answered") {
      remember(asked, answer);
      return { scope, entries: answer.entries, truncated: answer.truncated };
    }
    return { scope, ...refused(answer) };
  } catch (error) {
    return { scope, refusal: "unreachable", why: saidBy(error) };
  }
}

/** The levels a folder is under, asked at once, for one that is not being typed. */
export function levelsTo(
  asked: Asked,
  folder: string,
): Promise<readonly Level[]> {
  return Promise.all(
    scopesAlong(parsePath(folder)).map((scope) => levelOf(asked, scope)),
  );
}

/**
 * What each level along a typed path holds, asked of the destination as the
 * path moves. Called while a component is being set up, whose lifetime its
 * effects share.
 */
export class Levels {
  readonly #asked: () => Asked;

  all = $state.raw<readonly Level[]>([]);
  /** The newest round of asks is still out. */
  unanswered = $state(false);

  /**
   * `ondropped` is told, before the page changes, that the path moved to a
   * level nobody has answered for yet, and `onanswered` once one has.
   */
  constructor(
    asked: () => Asked,
    value: () => string,
    {
      ondropped,
      onanswered,
    }: { ondropped?: () => void; onanswered?: () => void } = {},
  ) {
    this.#asked = asked;
    const scopes = $derived(scopesAlong(parsePath(value())));

    // Every answer but the newest is dropped: typing a segment leaves several
    // rounds of asks in flight, and without this a slower one paints the
    // entries of a scope already left.
    let asking = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    $effect.pre(() => {
      const wanted = scopes;
      const mine = (asking += 1);

      // What is still true is drawn while everything is asked for again: the
      // levels the path still runs through, then whatever was last told about
      // the rest. Untracked: the answer below writes `all`, and an effect
      // depending on it would ask again for every answer it drew.
      untrack(() => {
        const kept = [
          ...alignedTo(this.all, wanted),
          ...this.#heldPast(this.all, wanted),
        ];
        if (kept.length < wanted.length) ondropped?.();
        this.all = kept;
      });

      clearTimeout(timer);
      timer = setTimeout(() => {
        this.unanswered = true;
        void (async () => {
          const answers = await Promise.all(
            wanted.map((scope) => levelOf(this.#asked(), scope)),
          );
          if (mine !== asking) return;

          this.all = answers;
          this.unanswered = false;
          onanswered?.();
        })();
      }, SETTLING);

      return () => clearTimeout(timer);
    });
  }

  /**
   * What each level past the ones still drawn was last told, so a line opened
   * a second time, or a folder gone back to, draws at once. A level per segment
   * is a request per segment, and this asks them all again on every keystroke
   * that changes the path — the debounce spends a part of that wait, and this
   * fills the rest of it with what was true a moment ago. It stops at the first
   * scope nothing is held for, since levels are held by depth.
   */
  #heldPast(
    levels: readonly Level[],
    scopes: readonly string[],
  ): readonly Level[] {
    const held: Level[] = [];
    for (const scope of scopes.slice(alignedTo(levels, scopes).length)) {
      const kept = recall(at(this.#asked(), scope));
      if (kept === undefined) break;
      held.push({ scope, entries: kept.entries, truncated: kept.truncated });
    }
    return held;
  }
}

/** Whether a listed entry is a folder or a note, the two a note can be placed by. */
export function placeable(entry: CandidateEntry): boolean {
  return entry.scope !== undefined || /\.(md|markdown)$/i.test(entry.label);
}

/**
 * A word and a mark, never a sentence. **`unreachable` here is the
 * destination**, not the pool, whose being out of reach the shell says once,
 * on its own line. It is an ordinary state and not one of the three
 * alarms: the line is still typed, the record is still made, and the delivery
 * is deferred, which is exactly what `best effort` says. The detail is kept
 * where a hover reaches it rather than spent on a line.
 */
function refused(
  answer: Exclude<DestinationCandidates, { kind: "answered" }>,
): { refusal: Refusal; why?: string } {
  if (answer.kind === "not-offered") return { refusal: "not offered" };
  if (answer.kind === "unusable") {
    return { refusal: "unusable", why: answer.detail };
  }
  return { refusal: "unreachable", why: answer.detail };
}
