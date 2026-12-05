import { offered } from "@notemap/capture";

import { EXIT, UsageError } from "#system/exit";

import type { Context } from "./context";

const KEYS = ["frecency", "name"] as const;

type Key = (typeof KEYS)[number];

function keyOf(argv: readonly string[]): Key {
  if (argv.length === 0) return "frecency";
  const [flag, key, ...rest] = argv;
  if (flag === "--by" && rest.length === 0 && KEYS.includes(key as Key)) {
    return key as Key;
  }
  throw new UsageError("tags takes --by frecency or --by name");
}

/**
 * The cached tags, as the pool last ranked them and with the trigger tags
 * nothing carries yet after them, or every one of them by name.
 */
export async function tags(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  const by = keyOf(argv);
  const store = context.store();
  const [inUse, templates] = await Promise.all([
    store.readTags(),
    store.readTemplates(),
  ]);
  const names = offered(
    inUse.map((one) => one.name),
    templates,
  );
  const printed =
    by === "name"
      ? [...names].sort(
          (a, b) =>
            a.localeCompare(b, undefined, { sensitivity: "base" }) ||
            a.localeCompare(b),
        )
      : names;
  for (const name of printed) context.io.out(name);
  return EXIT.done;
}
