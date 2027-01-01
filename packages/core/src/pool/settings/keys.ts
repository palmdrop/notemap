import type { ChosenKeys, KeyChange } from "#types/domain/pool-setting";
import type { JsonValue } from "#types/json";

/** How many commands may have a key of their own choosing at once. */
export const MOST_KEYS = 500;

/** The longest a command's id or a key may be. */
export const LONGEST_NAME = 64;

function named(value: JsonValue | undefined): value is string {
  return (
    typeof value === "string" && value !== "" && value.length <= LONGEST_NAME
  );
}

/** The change a value says, or nothing where it is not one. */
export function keyChangeOf(value: JsonValue): KeyChange | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const { command, key, reset, ...rest } = value as Record<string, JsonValue>;
  if (!named(command) || Object.keys(rest).length > 0) return undefined;

  if (reset === true && key === undefined) return { command, reset };
  if (reset === undefined && (key === null || named(key))) {
    return { command, key };
  }
  return undefined;
}

/** The key chosen for a command, `null` for none, and nothing where it has its default. */
export function chosenFor(
  keys: ChosenKeys,
  command: string,
): string | null | undefined {
  return Object.hasOwn(keys, command) ? keys[command] : undefined;
}

export function withKeyChange(keys: ChosenKeys, change: KeyChange): ChosenKeys {
  const others = Object.entries(keys).filter(([id]) => id !== change.command);
  return Object.fromEntries(
    "reset" in change ? others : [...others, [change.command, change.key]],
  );
}
