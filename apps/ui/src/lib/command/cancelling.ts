import type { Item } from "@notemap/client";

import { cancelRouting } from "../routing/firing";
import { firings, phaseOf } from "../routing/firings.svelte";

import type { Command } from "./command";

/**
 * Taking back an item's routes while they are in their window, or nothing
 * where none is. One goes at once; of several, a person picks which.
 */
export function cancelling(item: Item): Command | undefined {
  const flying = firings.open.filter(
    (one) => one.item === item.id && phaseOf(one, firings.now) === "window",
  );
  const [first, ...rest] = flying;
  if (first === undefined) return undefined;
  const on = { kind: "capture", item } as const;
  if (rest.length === 0) {
    return {
      id: "cancel-route",
      on,
      run: () => void cancelRouting(first.record, first.item, first.name),
    };
  }
  return {
    id: "cancel-route",
    on,
    choices: flying.map((one) => ({
      key: one.record,
      label: one.name,
      ...(one.where === undefined ? {} : { said: one.where }),
      run: () => void cancelRouting(one.record, one.item, one.name),
    })),
  };
}
