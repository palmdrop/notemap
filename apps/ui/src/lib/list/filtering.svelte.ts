import { tick, untrack } from "svelte";

import { goto } from "$app/navigation";
import { page } from "$app/state";

import { WHOLE, type Filter, type Order } from "@notemap/client";

import { client } from "$lib/client/client";
import {
  filterFor,
  GOING,
  placeKey,
  readIn,
  toggled,
  withFilter,
  withWords,
  wordsIn,
  type FilterKind,
} from "./filter";
import { cameBack } from "./arrival";
import { leave } from "$lib/frame/leaving.svelte";
import { afterPaint } from "$lib/frame/painted";
import { begin } from "$lib/frame/under-way.svelte";
import { keyFor, orderFor } from "./order";
import { keepPlace, restorePlace } from "./scroll-mark";
import type { View } from "./view";

export type Filtering = {
  /** What a press asked for the moment it is made; what the address names otherwise. */
  readonly filter: Filter;
  /** Where this reading keeps its scroll, apart from every other filter's. */
  readonly place: string;
  /**
   * Reads the surface through the filter its address names, for its first
   * drawing: `fromStart` where it was come to rather than come back to.
   */
  arrive(fromStart: boolean): Promise<void>;
  /**
   * The first drawing is on screen: come back to, the view goes back where it
   * was left. The place is kept from here on, and not before, as whatever the
   * page scrolled to while it was drawn is not where the reader was.
   */
  drawn(back: boolean): void;
  /** The words, as they were typed. */
  readonly words: string;
  toggle(kind: FilterKind, value: string): void;
  /**
   * Read through these words. The first change of a run of typing pushes an
   * entry, so going back takes the words off; the rest replace it.
   */
  search(words: string, push: boolean): void;
  clear(): void;
};

/**
 * A queue or a feed read through the filter on its address, followed as the
 * address moves — back and forward go through filters — and changed by pushing
 * a new one. Each filter keeps its own scroll place. A change is drawn in the
 * filter at once and goes to the address once that is painted, every change
 * made before then going as one. Called while a component is being set up,
 * whose lifetime its effects share.
 */
export function filtering(
  surface: "queue" | "feed",
  how: () => { readonly view: View; readonly order: Order },
  /** The address has named another filter, and the surface is read through it. */
  onmove: () => void,
): Filtering {
  // The queue takes tags and sources alone; anything else on its address is
  // not what it is read through.
  function readAt(url: URL): Filter {
    const named = filterFor(url);
    return surface === "feed"
      ? named
      : { ...named, states: [], destinations: [] };
  }

  /** The same for two addresses the surface reads the same, its words as typed. */
  function nameOf(url: URL): string {
    return `${placeKey(surface, readAt(url))}\u0002${wordsIn(url)}`;
  }

  const named = $derived(readAt(page.url));
  const address = $derived(nameOf(page.url));
  const place = $derived(placeKey(surface, named));

  /** The address the presses since the last navigation ask for, and whether any of them pushed. */
  let wanted = $state.raw<{ readonly to: URL; readonly push: boolean }>();
  /** What the last navigation went to, until the address has moved. */
  let sent: string | undefined;
  let cancel: (() => void) | undefined;

  const filter = $derived(wanted === undefined ? named : readAt(wanted.to));

  // Let go of while rows are being drawn, come back to or under a new filter: a
  // list growing or shrinking scrolls the page, and that is not somewhere the
  // reader went.
  let kept = $state<string | undefined>(
    cameBack() ? undefined : untrack(() => place),
  );
  $effect(() => (kept === undefined ? undefined : keepPlace(kept)));

  let entered = untrack(() => place);
  $effect(() => {
    const now = place;
    const read = named;
    if (now === entered) return;
    entered = now;
    untrack(() => {
      kept = undefined;
      onmove();
      void (async () => {
        await client.enter(
          surface,
          orderFor(surface, page.url),
          read,
          surface === "feed" ? keyFor(page.url) : undefined,
        );
        await tick();
        if (entered !== now) return;
        restorePlace(now);
        kept = now;
      })();
    });
  });

  function letGo(): void {
    cancel?.();
    cancel = undefined;
    wanted = undefined;
  }

  // The address moved. Where it names what was asked for, that has landed;
  // where it is a navigation of ours landing behind a later press, that press
  // still waits; anywhere else the reader went, back or forward, and what was
  // asked for goes.
  $effect(() => {
    const now = address;
    untrack(() => {
      const ours = sent === now;
      sent = undefined;
      if (wanted !== undefined && (!ours || nameOf(wanted.to) === now)) letGo();
    });
  });

  const waiting = $derived(wanted !== undefined);
  $effect(() => (waiting ? untrack(begin) : undefined));
  $effect(() => () => cancel?.());

  function go(): void {
    cancel = undefined;
    const going = wanted;
    if (going === undefined) return;
    const to = nameOf(going.to);
    sent = to;
    // Settled with the address elsewhere: cancelled, as an edit kept open
    // cancels it, or failed.
    const settled = () => {
      if (sent !== to) return;
      sent = undefined;
      letGo();
    };
    const { view, order } = how();
    void goto(
      readIn(going.to, view, order),
      going.push ? GOING : { ...GOING, replaceState: true },
    ).then(settled, settled);
  }

  function ask(to: URL, push: boolean): void {
    if (sent === undefined && nameOf(to) === address) {
      letGo();
      return;
    }
    wanted = { to, push: push || wanted?.push === true };
    cancel ??= afterPaint(go);
  }

  function filterTo(to: Filter): void {
    leave(() => ask(withFilter(wanted?.to ?? page.url, to), true));
  }

  return {
    get filter() {
      return filter;
    },

    get place() {
      return place;
    },

    get words() {
      return wordsIn(wanted?.to ?? page.url);
    },

    async arrive(fromStart) {
      await client.enter(
        surface,
        orderFor(surface, page.url),
        named,
        surface === "feed" ? keyFor(page.url) : undefined,
        fromStart,
      );
      await tick();
    },

    drawn(back) {
      if (back) restorePlace(place);
      kept = place;
    },

    toggle(kind, value) {
      filterTo(toggled(filter, kind, value));
    },

    search(words, push) {
      ask(withWords(wanted?.to ?? page.url, words), push);
    },

    clear() {
      filterTo(WHOLE);
    },
  };
}
