import { saidIn, type ItemId } from "@notemap/client";
import { about, done, inOrder, stateSaid } from "@notemap/capture";

import { EXIT, UsageError } from "#system/exit";
import { said } from "#system/io";

import type { Context } from "./context";

/** What waits, oldest first, read from the store without a client. */
export async function outbox(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  if (argv.length > 0) throw new UsageError("outbox takes nothing");
  const store = context.store();
  const [operations, items] = await Promise.all([
    store.readOutbox(),
    store.readItems(),
  ]);
  const words = new Map(items.map((item) => [item.id, item]));
  const held = (id: ItemId) => {
    const item = words.get(id);
    return item === undefined ? undefined : saidIn(item.payload);
  };

  for (const entry of inOrder(operations)) {
    const columns = [
      entry.id,
      stateSaid(entry).toLowerCase(),
      entry.at,
      done(entry.operation),
      about(entry.operation, held) ?? "",
      ...(entry.failure === undefined ? [] : [entry.failure]),
    ];
    context.io.out(columns.map((one) => one.replace(/\s+/gu, " ")).join("\t"));
  }
  return EXIT.done;
}

/** Lets go of one operation, which a refused one waits for. */
export async function dismiss(
  argv: readonly string[],
  context: Context,
): Promise<number> {
  const [id, ...rest] = argv;
  if (id === undefined || rest.length > 0) {
    throw new UsageError(
      "dismiss takes the id of one operation, as outbox lists it",
    );
  }
  const waiting = await context.store().readOutbox();
  if (!waiting.some((entry) => entry.id === id)) {
    context.io.err(`Nothing in the outbox is ${id}.`);
    return EXIT.nothing;
  }

  const client = context.open(await context.config());
  try {
    await client.dismiss(id as Parameters<typeof client.dismiss>[0]);
    context.io.err("Dismissed.");
    return EXIT.done;
  } catch (error) {
    context.io.err(`It could not be dismissed: ${said(error)}`);
    return EXIT.nothing;
  } finally {
    await client.close();
  }
}
