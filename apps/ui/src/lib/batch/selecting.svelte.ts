import type { Command } from "$lib/command/command";

/**
 * Rows selected for a batch take the head: how many, a way out, All, and
 * when wide what they can be given. Set while the list's bar is mounted.
 */
export type Selecting = {
  readonly count: number;
  /** As many as one batch takes: nothing more is selected. */
  readonly full: string | undefined;
  readonly all: Command;
  readonly clear: () => void;
  readonly deeds: readonly Command[];
};

let current = $state.raw<Selecting | undefined>(undefined);

export const selecting = {
  get current(): Selecting | undefined {
    return current;
  },
};

/** Registers the selection for as long as the calling component lives. */
export function selects(read: () => Selecting | undefined): void {
  $effect(() => {
    const now = read();
    if (now === undefined) return;
    current = now;
    return () => {
      if (current === now) current = undefined;
    };
  });
}
