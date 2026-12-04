import { spawn, type StdioOptions } from "node:child_process";

export type Ran = {
  readonly code: number;
  readonly stdout: Buffer;
};

/** A tool the machine is expected to have, and does not. */
export class MissingTool extends Error {
  readonly tool: string;

  constructor(tool: string) {
    super(`${tool} is not installed`);
    this.tool = tool;
  }
}

export type Running = (
  command: string,
  args: readonly string[],
  options?: {
    readonly tty?: boolean;
    /** The terminal whole, standard output too, for a tool that draws there; nothing is read. */
    readonly terminal?: boolean;
    readonly cwd?: string;
    readonly env?: NodeJS.ProcessEnv;
  },
) => Promise<Ran>;

/**
 * Runs a tool to its end and answers what it printed. With `tty` it has the
 * terminal for its keys and its drawing, and only its standard output is read.
 */
export const run: Running = (command, args, options = {}) =>
  new Promise((resolve, reject) => {
    const stdio: StdioOptions = options.terminal
      ? "inherit"
      : options.tty
        ? ["inherit", "pipe", "inherit"]
        : ["ignore", "pipe", "ignore"];
    const child = spawn(command, args, {
      stdio,
      ...(options.cwd === undefined ? {} : { cwd: options.cwd }),
      ...(options.env === undefined ? {} : { env: options.env }),
    });
    const chunks: Buffer[] = [];
    child.stdout?.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.on("error", (error: NodeJS.ErrnoException) => {
      reject(error.code === "ENOENT" ? new MissingTool(command) : error);
    });
    child.on("close", (code) => {
      resolve({ code: code ?? 1, stdout: Buffer.concat(chunks) });
    });
  });

/** The first of these the machine has, by running it. */
export async function firstOf<T>(
  tries: readonly (() => Promise<T>)[],
  missing: string,
): Promise<T> {
  for (const attempt of tries) {
    try {
      return await attempt();
    } catch (error) {
      if (!(error instanceof MissingTool)) throw error;
    }
  }
  throw new MissingTool(missing);
}
