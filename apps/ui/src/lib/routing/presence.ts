import type { Presence } from "@notemap/client";

import type { Look } from "../destinations/looks";

/**
 * What withdrawing asks, given what the destination found. It says whether the
 * thing is there and never what is in it: a file still there may have been
 * emptied or rewritten since, and nothing read it to find out.
 */
export function askingToWithdraw(
  presence: Presence | undefined,
  look: Look,
  pointer: string | undefined,
): string {
  if (presence?.kind === "present") {
    if (!look.byPath && presence.of > 1) {
      const counted = look.unit === undefined ? "" : ` ${look.unit}s`;
      return `${String(presence.found)} of ${String(presence.of)}${counted} are still there. Withdraw anyway?`;
    }
    return `${thing(look, pointer)} is still there. Withdraw anyway?`;
  }

  if (presence?.kind === "absent") {
    return `${thing(look, pointer)} is not there any more. Withdraw?`;
  }

  return "Withdraw?";
}

function thing(look: Look, pointer: string | undefined): string {
  if (look.unit === undefined) return "It";
  if (!look.byPath) return `The ${look.unit}`;
  const name = pointer
    ?.split("/")
    .filter((part) => part !== "")
    .at(-1);
  return name === undefined ? `The ${look.unit}` : `The ${look.unit} ${name}`;
}
