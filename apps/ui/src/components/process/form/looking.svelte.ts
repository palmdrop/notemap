import { makingOf } from "$lib/routing/forecast";
import { levelsTo } from "$lib/routing/levels.svelte";

import type { Decision } from "../decision.svelte";

/**
 * Looks for the folder a decision goes into for as long as nobody has. One whose
 * levels cannot be had is taken to be there, which asks nothing about it.
 * Called while a component is being set up, whose lifetime its effect shares.
 */
export function lookForFolder(decision: Decision): void {
  const field = $derived(
    decision.fields.find(
      (one) => one.listable && (one.path === true || one.path === "folders"),
    )?.name,
  );

  $effect(() => {
    if (!decision.folderUnseen) return;
    const { folder } = decision;
    const { chosen, capability } = decision.held;
    if (
      chosen === undefined ||
      capability === undefined ||
      field === undefined
    ) {
      decision.found(true);
      return;
    }

    let live = true;
    void levelsTo({ destination: chosen, capability, field }, folder).then(
      (levels) => {
        if (live) decision.found((makingOf(levels, folder) ?? []).length === 0);
      },
    );
    return () => {
      live = false;
    };
  });
}
