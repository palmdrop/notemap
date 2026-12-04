import { remaining } from "@notemap/capture";
import type { ClientStore } from "@notemap/client";

import { EXIT, UsageError } from "#system/exit";

import type { Context } from "./context";
import { watch } from "./watch";

/** How many captures the pool refused, which wait for `dismiss`. */
export const refusedIn = async (store: ClientStore): Promise<number> =>
  (await store.readOutbox()).filter((entry) => entry.state === "refused")
    .length;

export const refusedSaid = (count: number): string =>
  `${String(count)} refused — see notemap outbox.`;

export const waitingSaid = (waiting: number, refused = 0): string =>
  [
    waiting === 0 && refused === 0
      ? "Nothing waits."
      : waiting === 0
        ? undefined
        : `${String(waiting)} waiting to send.`,
    refused === 0 ? undefined : refusedSaid(refused),
  ]
    .filter((one) => one !== undefined)
    .join(" ");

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
    const refused = await refusedIn(context.store());
    context.io.err(waitingSaid(waiting, refused));
    return waiting === 0 && refused === 0 ? EXIT.done : EXIT.waiting;
  } finally {
    await client.close();
  }
}
