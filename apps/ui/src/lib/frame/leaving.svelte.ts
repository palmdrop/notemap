import { tick } from "svelte";
import type { BeforeNavigate } from "@sveltejs/kit";

import { goto } from "$app/navigation";

import { topModal, type Standing } from "../input/modal";

/**
 * The one thing open at a time that leaving would lose — an edit, a settings
 * form, a route begun and not sent — and the question asked of anybody leaving
 * it with changes. Every way out goes through `leave`, which goes on at once
 * where nothing would be lost and asks otherwise: save, revert, or stay.
 */
export type Open = {
  /** Which capture it is, for a question asked wherever the row has scrolled to. */
  readonly about: string;
  readonly changed: () => boolean;
  /**
   * Attaches what the edit holds and sends it, answering whether it saved. A
   * `false` is an edit still open holding the words, having said why.
   */
  readonly save: () => Promise<boolean>;
  /** Lets the changes go and closes the edit. */
  readonly revert: () => void;
  /** Back into the field, the row brought into view. */
  readonly resume: () => void;
};

/** What is open, the latest last: a route begun in a box over an edit is two. */
let standing: readonly Open[] = [];

/** The one a way out would lose first. */
function losing(): Open | undefined {
  return standing.findLast((one) => one.changed());
}

let asking = $state.raw<
  | {
      readonly edit: Open;
      readonly then: () => void;
      /** The dialog that stood as it was asked, which the question is drawn over. */
      readonly under: Standing | undefined;
    }
  | undefined
>(undefined);

/**
 * Between an answer and what it goes on to: closing the dialog hands the focus
 * back to wherever it was, and a focus landing back in the capture box is not
 * somebody leaving the edit again.
 */
let settling = false;

/** Holds the edit as open until the returned function lets it go. */
export function opened(edit: Open): () => void {
  standing = [...standing, edit];
  return () => {
    standing = standing.filter((one) => one !== edit);
    if (asking?.edit === edit) asking = undefined;
  };
}

/** What else is open and would lose something, for a surface over it that goes on to another page. */
export function beneath(edit: Open): Open | undefined {
  return standing.findLast((one) => one !== edit && one.changed());
}

/** Whether leaving now would lose something. */
export function unsaved(): boolean {
  return losing() !== undefined;
}

/**
 * Goes on once nothing would be lost by it. `only` is the one thing a way out
 * closes, where it leaves the rest of the page standing.
 */
export function leave(then: () => void, only?: Open): void {
  if (asking !== undefined || settling) return;
  const edit =
    only === undefined ? losing() : only.changed() ? only : undefined;
  if (edit === undefined) {
    then();
    return;
  }
  asking = {
    edit,
    // Something else begun is asked about in its turn.
    then: only === undefined ? () => leave(then) : then,
    under: topModal(),
  };
}

/**
 * For a navigation nothing asked about first — a link, the browser's back, a
 * tab closing: one that would lose something is held and asked about, and once
 * answered goes on as near the way it would have as the navigation says —
 * back and forward through history, a link out of the app to the browser, any
 * other to its address. Whether it was held is the answer. A way out of the
 * shell's own that carries history state asks through `leave` before it goes.
 */
export function held(navigation: BeforeNavigate): boolean {
  if (!unsaved()) return false;
  navigation.cancel();
  const { type, to, delta, willUnload } = navigation;
  if (type === "leave" || to === null) return true;
  leave(() => {
    if (type === "popstate") history.go(delta ?? 0);
    else if (willUnload) location.assign(to.url);
    else void goto(to.url);
  });
  return true;
}

export const question = {
  /** The edit being asked about, which is the one that draws the question. */
  get about(): Open | undefined {
    return asking?.edit;
  },
};

export async function answer(
  choice: "save" | "revert" | "stay",
): Promise<void> {
  const pending = asking;
  if (pending === undefined) return;
  const { edit, then, under } = pending;

  settling = true;
  const drawn = topModal();
  asking = undefined;
  try {
    // The dialog goes first: nothing behind a modal can take the focus.
    await tick();
    if (drawn !== under) await drawn?.gone;

    if (choice === "stay") {
      edit.resume();
      return;
    }

    if (choice === "save") {
      // An edit that could not be saved is not left behind: going on would
      // take the words with it, and the notice naming the file is not an
      // answer to what was asked here.
      if (!(await edit.save())) {
        edit.resume();
        return;
      }
    } else {
      edit.revert();
    }

    standing = standing.filter((one) => one !== edit);
  } finally {
    settling = false;
  }
  then();
}
