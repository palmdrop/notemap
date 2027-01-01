import { observed } from "$lib/client/observed.svelte";

import {
  saidBy,
  type Destination,
  type ResolvedRoutingTemplate,
  type RoutingTemplate,
} from "@notemap/client";

import { client } from "$lib/client/client";
import { search } from "@notemap/text";
import {
  DISCARD,
  HAND,
  MANUAL,
  refusalFor,
  type ByHand,
} from "$lib/routing/processing";
import { discard } from "$lib/routing/quick";
import { quick } from "$lib/routing/quicking.svelte";
import { steady } from "$lib/list/steady";
import { lookOf, type Look } from "$lib/destinations/looks";

import type { Decision } from "./decision.svelte";

/**
 * Where the route goes: the templates, the destinations and the two by hand,
 * narrowed together by what the line holds, each saying why it cannot be
 * taken where it cannot.
 */
export class Choosing {
  readonly #decision: Decision;
  readonly #offline: () => boolean;
  /** Everything but the item back as the surface opened it. */
  readonly #release: () => void;
  /** On to the next item, after a decision that needs no destination. */
  readonly #advance: () => Promise<void>;

  readonly #destinations = observed(client.destinations.all);
  readonly #kinds = observed(client.destinations.allKinds);
  readonly #templates = observed(client.templates.all);
  /** In the order the item opened with, for as long as it stays open. */
  readonly #steadyDestinations = steady<Destination>((one) => one.id);
  readonly #steadyTemplates = steady<RoutingTemplate>((one) => one.id);

  constructor(
    decision: Decision,
    {
      offline,
      release,
      advance,
    }: {
      offline: () => boolean;
      release: () => void;
      advance: () => Promise<void>;
    },
  ) {
    this.#decision = decision;
    this.#offline = offline;
    this.#release = release;
    this.#advance = advance;
  }

  readonly destinations = $derived(
    this.#steadyDestinations.hold(this.#destinations.current),
  );

  readonly templates = $derived(
    this.#steadyTemplates.hold(this.#templates.current),
  );

  /**
   * Why each entry cannot be taken, templates, destinations and the two by hand
   * alike. The line reads it to refuse a name, and the bands draw it beside
   * one. Never a pattern: expansion is statically total, so a template that
   * saved applies to any item.
   */
  readonly unusable = $derived.by(() => {
    const all: Record<string, string | undefined> = {};
    for (const one of this.destinations) {
      all[one.id] = this.#reasonFor(one.id);
    }
    for (const one of this.templates) {
      all[one.id] = this.#templateReason(one);
    }
    for (const one of HAND) {
      all[one.id] = refusalFor(
        one.id as ByHand,
        this.#decision.item,
        this.#offline(),
      );
    }
    return all;
  });

  #reasonFor(id: string): string | undefined {
    if (this.#offline()) return "pool out of reach";
    return this.#decision.refusing[id];
  }

  /**
   * What the cache alone can say. What only the destination can — a capability
   * it no longer declares — is learnt by taking one, as it is for a
   * destination, and lands in `refusing`.
   */
  #templateReason(one: RoutingTemplate): string | undefined {
    const destination = this.destinations.find(
      (each) => each.id === one.destination,
    );
    if (destination === undefined) return "its destination was deleted";
    if (destination.retired === true) return "its destination is disabled";
    if (this.#offline()) return "pool out of reach";
    const { refusing } = this.#decision;
    return refusing[one.id] ?? refusing[one.destination];
  }

  /**
   * Whether one that was refused is worth taking again, which `taken` does:
   * only where it was asked and said no, and not where nothing speaks its kind,
   * which asking again cannot change.
   */
  mayTryAgain(id: string): boolean {
    if (this.#offline()) return false;
    const template = this.templates.find((one) => one.id === id);
    const at = template?.destination ?? id;
    const destination = this.offeredDestinations.find((one) => one.id === at);
    if (destination === undefined) return false;
    const spoken = this.#kinds.current?.some(
      (kind) => kind.name === destination.kind,
    );
    return spoken !== false && this.unusable[id] !== undefined;
  }

  /** The three bands, narrowed together by what the line holds. */
  #byName<T extends { readonly name: string }>(list: readonly T[]) {
    return search(list, this.#decision.typed, (one) => [one.name]);
  }

  readonly templatesShown = $derived.by(() => this.#byName(this.templates));
  /** A disabled destination is not somewhere to route to, and is not offered as one. */
  readonly offeredDestinations = $derived.by(() =>
    this.destinations.filter((one) => one.retired !== true),
  );
  readonly destinationsShown = $derived.by(() =>
    this.#byName(this.offeredDestinations),
  );
  readonly handShown = $derived.by(() => this.#byName(HAND));

  /** The one entry the line has narrowed to, which `⏎` takes and the bands draw bold. */
  readonly hit = $derived.by(() => {
    if (this.#decision.typed === "") return undefined;
    const all = [
      ...this.templatesShown,
      ...this.destinationsShown,
      ...this.handShown,
    ].filter((one) => this.unusable[one.id] === undefined);
    return all.length === 1 ? all[0]?.id : undefined;
  });

  /** How the destination an id names is drawn, by its kind. */
  lookOf(id: string | undefined): Look {
    return lookOf(
      this.#kinds.current,
      this.destinations.find((each) => each.id === id)?.kind,
    );
  }

  /** The typed line knows only names and ids; which band one came from is read here. */
  async taken(id: string): Promise<void> {
    const template = this.templates.find((one) => one.id === id);
    if (template !== undefined) {
      await this.take(template);
      return;
    }
    await this.choose(id);
  }

  /**
   * A template is where the decision starts, not a form that refuses to be
   * corrected: what it resolved to is drawn on the line and stays editable.
   */
  async take(one: RoutingTemplate): Promise<void> {
    const decision = this.#decision;
    this.#release();
    const taking = decision.take(one);

    let answer: ResolvedRoutingTemplate;
    try {
      answer = await client.templates.resolve(decision.item.id, one.id);
    } catch (error) {
      decision.refuse(one.id, saidBy(error), taking);
      return;
    }
    if (!decision.resolve(taking, answer)) return;
    await this.#describe(answer.destination, taking);
  }

  /**
   * Discard is decided at once and Manual once its sheet is, and the page moves on. A
   * destination is described, I/O that may hang on an unmounted drive, so it
   * happens for the chosen one alone.
   */
  async choose(id: string): Promise<void> {
    const decision = this.#decision;
    if (id === DISCARD) {
      discard(decision.item);
      await this.#advance();
      return;
    }

    if (id === MANUAL) {
      quick.manual(decision.item.id, () => void this.#advance());
      return;
    }

    await this.#describe(id, decision.settle(id));
  }

  async #describe(id: string, taking: number): Promise<void> {
    const decision = this.#decision;
    try {
      const report = await client.destinations.describe(id);
      if (report.kind === "described") {
        decision.describe(id, report, taking);
        return;
      }

      // Present and unavailable: it stays in the list saying why, rather than
      // disappearing or looking routable.
      decision.refuse(id, `${report.kind} — ${report.detail}`, taking);
    } catch (error) {
      decision.refuse(id, saidBy(error), taking);
    }
  }
}
