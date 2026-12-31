import { saidBy, type Item } from "@notemap/client";

import { client } from "$lib/client/client";

import { Choosing } from "./choosing.svelte";
import { Decision, type Held } from "./decision.svelte";
import { Questions } from "./form/questions.svelte";
import type { Stood } from "./form/walk.svelte";
import { Previewing } from "./previewing.svelte";
import { Sending, type Drawn } from "./sending.svelte";
import { Steps } from "./steps.svelte";

/**
 * One item's route, from the first thing chosen until it is sent, whichever
 * surface draws it. Made while a component is being set up, whose lifetime
 * its effects share.
 */
export class Route {
  readonly decision: Decision;
  readonly questions: Questions;
  readonly steps: Steps;
  readonly previewing: Previewing;
  readonly sending: Sending;
  readonly choosing: Choosing;

  readonly #held: () => Item;

  /** How far the form was scrolled as it was sent, for what is drawn in its place. */
  scrolled = 0;

  /** `held` is what the client holds of the item now: a tag taken here lands on it first. */
  constructor(item: () => Item, held: () => Item, offline: () => boolean) {
    this.#held = held;
    this.decision = new Decision(item);
    this.questions = new Questions(this.decision);
    this.steps = new Steps(this.decision);
    this.previewing = new Previewing(
      this.decision,
      () => this.steps.onPhone || this.questions.settled,
    );
    this.sending = new Sending(this.decision, this.steps, {
      tags: () => this.tags,
      summary: () => this.summary,
      offline,
      drawn: () => this.#drawn(),
      release: this.release,
    });
    this.choosing = new Choosing(this.decision, {
      offline,
      release: this.release,
      advance: () => this.sending.advance(),
    });
  }

  readonly tags = $derived.by(() =>
    (this.#held().tags ?? []).map((tag) => tag.name),
  );
  readonly summary = $derived.by(() => this.#held().routing);

  /** Whether what will be written has anything to be drawn. */
  readonly previewed = $derived.by(
    () =>
      this.decision.held.chosen !== undefined &&
      this.questions.settled &&
      (this.previewing.shown !== undefined ||
        this.previewing.pending ||
        this.previewing.failed !== ""),
  );

  /** What becomes of the words, as the form's line says it. */
  readonly wordsGone = $derived.by(() => ({
    value: this.decision.assetsOnly
      ? undefined
      : this.decision.carried().content === undefined
        ? "as captured"
        : "changed for this route",
    unset: "only the attachments go",
  }));

  /** The form's answers as they stand, to be read once the decision is let go. */
  #drawn(): Drawn {
    const { decision, previewing } = this;
    return {
      answers: this.questions.all.map(({ id, label, value, unset }) => ({
        id,
        label,
        value,
        unset,
      })),
      words: this.wordsGone,
      written:
        this.previewed && previewing.failed === ""
          ? {
              shown: previewing.pending ? undefined : previewing.shown,
              place: decision.previewPlace,
              attachments: decision.attachments,
            }
          : undefined,
    };
  }

  /** A wrong choice is not a reason to leave the surface. */
  readonly release = (): void => {
    this.sending.routed = undefined;
    this.decision.release();
    this.previewing.clear();
    this.steps.at = 0;
  };

  /** Something begun here would be lost by leaving. */
  get begun(): boolean {
    return (
      this.decision.entered &&
      this.sending.routed === undefined &&
      !this.sending.movingOn
    );
  }

  /**
   * Which destinations exist is not stable for the life of a connection, so
   * arriving reads them again rather than trusting what is held.
   */
  load(): void {
    void client.destinations.load().catch((error: unknown) => {
      this.decision.said = saidBy(error);
    });

    // Separately, and quietly: a pool that cannot answer for templates is a
    // band that stays empty, not a surface that cannot route to a destination.
    void client.templates.load().catch(() => undefined);
  }

  /** What is answered so far, for another surface to go on from. */
  hold(stood: Stood): Carried {
    return {
      item: this.decision.item.id,
      held: this.decision.hold(),
      words: this.decision.words,
      stood,
    };
  }

  /** Goes on from another surface, asking again what that one was still waiting for. */
  resume({ held, words }: Carried): void {
    this.decision.restore(held);
    this.decision.words = words;
    if (held.described !== undefined) return;
    if (held.applied !== undefined) void this.choosing.take(held.applied);
    else if (held.chosen !== undefined) void this.choosing.choose(held.chosen);
  }
}

/** A route begun on one surface and gone on with on another. */
export type Carried = {
  readonly item: string;
  readonly held: Held;
  readonly words: string | undefined;
  readonly stood: Stood;
};

let carried: Carried | undefined;

/** Left for the route page about to open. */
export function carry(route: Carried): void {
  carried = route;
}

/** What was left for this item, once: any other item's is let go. */
export function taken(item: string): Carried | undefined {
  const found = carried?.item === item ? carried : undefined;
  carried = undefined;
  return found;
}
