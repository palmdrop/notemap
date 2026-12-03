import { remaining } from "@notemap/capture";

import { EXIT, UsageError } from "#system/exit";

import type { Context } from "./context";
import { watch } from "./watch";

export const waitingSaid = (count: number): string =>
  count === 0 ? "Nothing waits." : `${String(count)} waiting to send.`;

/** Sends what waits, once; or, with `--watch`, until stopped. */
export async function drain(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  const unknown = argv.filter((one) => one !== "--watch");
  if (unknown.length > 0) {
    throw new UsageError(
      `drain takes --watch and nothing else, not ${unknown.join(" ")}`,
    );
  }
  const config = await context.config();
  if (config.url === undefined) {
    throw new UsageError(
      "Nowhere to send to: set url in cli.json, or NOTEMAP_URL.",
    );
  }
  if (argv.includes("--watch")) return watch(context, config);

  const client = context.open(config);
  try {
    const waiting = await remaining(client);
    context.io.err(waitingSaid(waiting));
    return waiting === 0 ? EXIT.done : EXIT.waiting;
  } finally {
    await client.close();
  }
}
