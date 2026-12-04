import { parseArgs } from "node:util";

import { chosen, type Supplied } from "@notemap/capture";

import { UsageError } from "#system/exit";

export type CaptureArguments = {
  /** The words typed; `undefined` where they are to be read from standard input. */
  readonly words: string | undefined;
  readonly tags: readonly string[];
  readonly files: readonly string[];
  readonly clipboard: boolean;
  readonly supplied: Supplied;
  readonly wait: boolean;
  /** The words are written in the editor, starting from any given. */
  readonly edit: boolean;
};

/** `TAG.FIELD=VALUE`, divided at the first `=` and the last dot before it. */
export function suppliedFrom(given: readonly string[]): Supplied {
  const supplied: Record<string, Record<string, string>> = {};
  for (const one of given) {
    const equals = one.indexOf("=");
    const key = equals === -1 ? one : one.slice(0, equals);
    const dot = key.lastIndexOf(".");
    const tag = key.slice(0, Math.max(dot, 0));
    const field = key.slice(dot + 1);
    if (equals === -1 || dot <= 0 || field === "") {
      throw new UsageError(`-a takes TAG.FIELD=VALUE, and was given ${one}`);
    }
    supplied[tag] = { ...supplied[tag], [field]: one.slice(equals + 1) };
  }
  return supplied;
}

function parsed(argv: readonly string[]) {
  try {
    return parseArgs({
      args: [...argv],
      allowPositionals: true,
      strict: true,
      options: {
        tag: { type: "string", short: "t", multiple: true },
        file: { type: "string", short: "f", multiple: true },
        clipboard: { type: "boolean", short: "c" },
        arg: { type: "string", short: "a", multiple: true },
        wait: { type: "boolean" },
        edit: { type: "boolean", short: "e" },
      },
    });
  } catch (error) {
    throw new UsageError(
      error instanceof Error ? error.message : String(error),
    );
  }
}

export function captureArguments(
  argv: readonly string[],
  stdinIsTerminal: boolean,
): CaptureArguments {
  const { values, positionals } = parsed(argv);
  const edit = values.edit ?? false;
  if (edit && !stdinIsTerminal) {
    throw new UsageError("-e needs a terminal for the editor");
  }
  const files = values.file ?? [];
  const clipboard = values.clipboard ?? false;
  // A launcher's standard input can be a pipe that never closes: read it only
  // where nothing else was given to capture.
  const fromStdin =
    !edit &&
    ((positionals.length === 1 && positionals[0] === "-") ||
      (positionals.length === 0 &&
        !stdinIsTerminal &&
        files.length === 0 &&
        !clipboard));
  const tags = chosen([], (values.tag ?? []).join(","));
  const supplied = suppliedFrom(values.arg ?? []);
  const untagged = Object.keys(supplied).find((tag) => !tags.includes(tag));
  if (untagged !== undefined) {
    throw new UsageError(
      `-a gives ${untagged} what it asks, but ${untagged} is not tagged with -t`,
    );
  }

  return {
    words: fromStdin ? undefined : positionals.join(" "),
    tags,
    files,
    clipboard,
    supplied,
    wait: values.wait ?? false,
    edit,
  };
}
