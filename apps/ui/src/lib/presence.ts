import type { Presence } from "@notemap/client";

/**
 * What withdrawing asks, given what the destination found. It says whether the
 * thing is there and never what is in it: a file still there may have been
 * emptied or rewritten since, and nothing read it to find out.
 */
export function askingToWithdraw(
  presence: Presence | undefined,
  kind: string | undefined,
  pointer: string | undefined,
): string {
  const unit = UNITS[kind ?? ""];

  if (presence?.kind === "present") {
    if (unit !== undefined && presence.of > 1) {
      return `${String(presence.found)} of ${String(presence.of)} ${unit}s are still there. Withdraw anyway?`;
    }
    return `${thing(unit, pointer)} is still there. Withdraw anyway?`;
  }

  if (presence?.kind === "absent") {
    return `${thing(unit, pointer)} is not there any more. Withdraw?`;
  }

  return "Withdraw?";
}

/** What a kind that does not write files makes, by kind. */
const UNITS: Readonly<Record<string, string>> = {
  arena: "block",
  karakeep: "bookmark",
};

function thing(unit: string | undefined, pointer: string | undefined): string {
  if (unit !== undefined) return `The ${unit}`;
  const name = pointer
    ?.split("/")
    .filter((part) => part !== "")
    .at(-1);
  return name === undefined ? "The file" : `The file ${name}`;
}
