import {
  capturing,
  described,
  landingWithin,
  type Attachable,
} from "@notemap/capture";

import { EXIT, UsageError } from "#system/exit";
import { said } from "#system/io";

import { captureArguments } from "./arguments";
import type { Context } from "./context";

export const CHANNEL = "cli";

const WAIT_MS = 30_000;

/**
 * Holds a capture in the outbox and exits; the drain sends it. With `--wait`
 * it stays until the capture reaches the pool, the pool refuses it, or thirty
 * seconds pass.
 */
export async function capture(
  argv: readonly string[],
  context: Context,
  waitMs = WAIT_MS,
): Promise<number> {
  const { io } = context;
  const given = captureArguments(argv, context.stdin.isTerminal);
  const config = given.wait ? await context.config() : {};
  if (given.wait && config.url === undefined) {
    throw new UsageError(
      "--wait needs somewhere to send to: set url in cli.json, or NOTEMAP_URL.",
    );
  }
  let text = given.words ?? (await context.stdin.read()).trimEnd();
  if (given.edit) {
    const written = await context.edit(text);
    if (written === undefined) {
      io.err("Nothing was captured: the editor exited with an error.");
      return EXIT.nothing;
    }
    text = written;
  }

  const files: Attachable[] = [...given.files];
  if (given.clipboard) {
    const picture = await context.clipboard();
    if (picture === undefined) {
      io.err("There is no picture on the clipboard.");
      return EXIT.nothing;
    }
    files.push(picture);
  }
  if (text.trim() === "" && files.length === 0) {
    io.err("Nothing to capture: give it words, a file or the clipboard.");
    return EXIT.nothing;
  }

  const client = context.open(config);
  try {
    const captured = await capturing(client, {
      channel: CHANNEL,
      text,
      files,
      tags: given.tags,
      arguments: given.supplied,
    });
    if (captured.kind === "refused") {
      io.err(`Nothing was captured: ${said(captured.error)}`);
      return EXIT.nothing;
    }

    io.out(captured.item);
    const what = described(text, files);
    if (!given.wait) {
      io.err(`Held — ${what}`);
      return EXIT.done;
    }

    const landed = await landingWithin(client, captured.operation, waitMs);
    switch (landed.kind) {
      case "landed":
        io.err(`Sent — ${what}`);
        return EXIT.done;
      case "refused":
        io.err(`Refused — ${landed.failure ?? what}`);
        return EXIT.nothing;
      case "dropped":
        io.err(`Dropped before it was sent — ${what}`);
        return EXIT.nothing;
      case "waiting":
        io.err(`Waiting to send — ${what}`);
        return EXIT.waiting;
    }
  } finally {
    await client.close();
  }
}
