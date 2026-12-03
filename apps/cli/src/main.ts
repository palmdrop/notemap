#!/usr/bin/env bun
import { live } from "#config/live";
import { capture } from "#commands/capture";
import { completion } from "#commands/completion";
import type { Context } from "#commands/context";
import { drain } from "#commands/drain";
import { dismiss, outbox } from "#commands/outbox";
import { tags } from "#commands/tags";
import { USAGE } from "#commands/usage";
import { EXIT, UsageError } from "#system/exit";
import { processIo, said } from "#system/io";
import { MissingTool } from "#system/run";

import manifest from "../../../package.json" with { type: "json" };

const COMMANDS: Readonly<
  Record<string, (argv: readonly string[], context: Context) => Promise<number>>
> = { capture, drain, outbox, dismiss, tags, completion };

async function main(argv: readonly string[]): Promise<number> {
  const [command, ...rest] = argv;

  if (command === undefined) {
    if (process.stdin.isTTY !== true || process.stdout.isTTY !== true) {
      throw new UsageError(
        "The capture box needs a terminal; see notemap --help.",
      );
    }
    const { box } = await import("./tui/box");
    return box(live());
  }
  if (command === "help" || command === "--help" || command === "-h") {
    processIo.out(USAGE);
    return EXIT.done;
  }
  if (command === "--version" || command === "-V") {
    processIo.out(manifest.version);
    return EXIT.done;
  }

  const handler = COMMANDS[command];
  if (handler === undefined) {
    throw new UsageError(`There is no command ${command}; see notemap --help.`);
  }
  return handler(rest, live(undefined, command === "drain"));
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    processIo.err(`notemap: ${said(error)}`);
    process.exitCode =
      error instanceof UsageError || error instanceof MissingTool
        ? EXIT.usage
        : EXIT.nothing;
  },
);
