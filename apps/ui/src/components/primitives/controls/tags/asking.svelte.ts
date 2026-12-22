import type { CandidateEntry } from "@notemap/client";

import type { Ask, Supplied } from "$lib/templates/asked";

/**
 * A trigger tag taken, and the values it is being given before it lands.
 * Without `ask`, what it asks is still being found out.
 */
type Stepping = {
  readonly tag: string;
  readonly ask?: Ask;
  readonly at: number;
  readonly values: Supplied;
};

/** What lands once the last field is given. */
export type Landing = { readonly tag: string; readonly supplied?: Supplied };

/**
 * What a trigger tag asks before it lands, one field at a time. Built while a
 * component is being set up, whose lifetime its effect shares.
 */
export class Asking {
  #stepping = $state<Stepping | undefined>(undefined);
  /** Which taking of a tag the question is for: one put away and taken again is a new one. */
  #taking = 0;

  /** What the destination answered for the field being asked, while it is the one asked. */
  #listed = $state<readonly CandidateEntry[]>([]);
  #listing = 0;

  readonly step = $derived(this.#stepping?.ask?.steps[this.#stepping.at]);

  /** What may be given for the field being asked. */
  readonly values = $derived<readonly CandidateEntry[]>(
    this.step?.closed !== undefined
      ? this.step.closed.map((one) => ({ label: one, value: one }))
      : this.#listed,
  );

  constructor() {
    $effect(() => {
      const asked = this.step;
      const earlier = this.#stepping?.values ?? {};
      const mine = (this.#listing += 1);
      this.#listed = [];
      if (asked?.listed === undefined) return;
      void asked.listed(earlier).then(
        (entries) => {
          if (mine === this.#listing) this.#listed = entries;
        },
        () => {
          // A destination that cannot answer leaves the field typed.
        },
      );
    });
  }

  /** Whether a tag is being asked about, found out or not. */
  get on(): boolean {
    return this.#stepping !== undefined;
  }

  get tag(): string | undefined {
    return this.#stepping?.tag;
  }

  /** The template's name, once what it asks is known. */
  get template(): string | undefined {
    return this.#stepping?.ask?.template;
  }

  /**
   * Starts asking about a tag while what it asks is found out. `land` is
   * called where it turns out to ask nothing.
   */
  begin(tag: string, asking: Promise<Ask | undefined>, land: () => void): void {
    const mine = (this.#taking += 1);
    this.#stepping = { tag, at: 0, values: {} };
    void asking.then((found) => {
      if (mine !== this.#taking || this.#stepping === undefined) return;
      if (found === undefined || found.steps.length === 0) {
        land();
        return;
      }
      this.#stepping = { ...this.#stepping, ask: found };
    });
  }

  /**
   * One field given: the next is asked, or what lands is returned. A value
   * left out is the default, which is the pool's to fill in.
   */
  give(value: string | undefined): Landing | undefined {
    const stepping = this.#stepping;
    const step = this.step;
    if (stepping?.ask === undefined || step === undefined) return undefined;
    const values =
      value === undefined
        ? stepping.values
        : { ...stepping.values, [step.field]: value };

    if (stepping.at + 1 < stepping.ask.steps.length) {
      this.#stepping = { ...stepping, at: stepping.at + 1, values };
      return undefined;
    }
    return {
      tag: stepping.tag,
      ...(Object.keys(values).length === 0
        ? {}
        : { supplied: $state.snapshot(values) as Supplied }),
    };
  }

  /** Back a field, or out of the question from the first: whether it is out. */
  back(): boolean {
    const stepping = this.#stepping;
    if (stepping === undefined) return true;
    this.#stepping =
      stepping.at === 0 ? undefined : { ...stepping, at: stepping.at - 1 };
    return this.#stepping === undefined;
  }

  clear(): void {
    this.#stepping = undefined;
  }
}
