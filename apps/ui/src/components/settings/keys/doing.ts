import { nameOf, type CommandId } from "$lib/command/catalogue";

/** What a row is in the middle of: waiting for a press, or asking about a key that is taken. */
export type Doing =
  | { readonly kind: "waiting"; readonly why?: string }
  | {
      readonly kind: "asking";
      readonly chord: string;
      readonly others: readonly CommandId[];
    };

/** Whose a key is: `Edit's and Write's`. */
export function belongingTo(ids: readonly CommandId[]): string {
  const names = ids.map((id) => `${nameOf(id)}'s`);
  const last = names.at(-1) ?? "";
  return names.length < 2
    ? last
    : `${names.slice(0, -1).join(", ")} and ${last}`;
}
