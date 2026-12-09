import { goto } from "$app/navigation";
import { itemHref } from "$components/item/href";

import { lastOpened } from "./last-opened.svelte";

/**
 * The item a double tap asked to open with its words in a field. Its own
 * surface takes the ask as it arrives, or as the ask comes after it: the first
 * tap of a double on the selected row has already opened it.
 */
let wanted = $state<string | undefined>(undefined);

export const editOnOpen = {
  get id(): string | undefined {
    return wanted;
  },
  ask(id: string): void {
    wanted = id;
  },
  /** Whether this item was asked for, which forgets the ask either way. */
  take(id: string): boolean {
    const asked = wanted === id;
    wanted = undefined;
    return asked;
  },
  forget(): void {
    wanted = undefined;
  },
};

/** Out to the item's own surface from a list, which marks it as the reader's place. */
export function openItem(id: string, editing = false): void {
  if (editing) editOnOpen.ask(id);
  else editOnOpen.forget();
  lastOpened.set(id);
  void goto(itemHref(id));
}
