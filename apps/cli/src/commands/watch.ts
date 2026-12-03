import { watch as watching } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";

import { remaining } from "@notemap/capture";

import type { Config } from "#config/config";
import { dataDirectory } from "#config/paths";
import { EXIT } from "#system/exit";
import { said } from "#system/io";

import { nextPause, refreshDue } from "./backoff";
import type { Context } from "./context";
import { waitingSaid } from "./drain";

const SETTLE_MS = 200;

const signalled = () =>
  new Promise<void>((resolve) => {
    process.once("SIGINT", () => resolve());
    process.once("SIGTERM", () => resolve());
  });

/** The operations the outbox holds, by the names of their files. */
async function held(directory: string): Promise<ReadonlySet<string>> {
  const names = await readdir(directory).catch(() => []);
  return new Set(names.filter((name) => name.endsWith(".json")));
}

/**
 * Drains on start, whenever an operation arrives in the outbox, and on a
 * doubling pause while anything waits. Its own drain rewrites the files it
 * sends, so what wakes it is a file it has not seen, not any change.
 */
export async function watch(
  context: Context,
  config: Config,
  stopped: Promise<void> = signalled(),
): Promise<number> {
  const { io } = context;
  const outbox = join(dataDirectory(context.place), "outbox");
  await mkdir(outbox, { recursive: true });

  let known: ReadonlySet<string> = new Set();
  let running: Promise<void> | undefined;
  let again = false;
  let pause: number | undefined;
  let retry: NodeJS.Timeout | undefined;
  let refreshed: number | undefined;
  let lastSaid: string | undefined;

  const say = (line: string) => {
    if (line !== lastSaid) io.err(line);
    lastSaid = line;
  };

  async function attempt(): Promise<void> {
    clearTimeout(retry);
    const client = context.open(config);
    try {
      const waiting = await remaining(client);
      if (waiting === 0) {
        pause = undefined;
        say(waitingSaid(0));
      } else {
        pause = nextPause(pause);
        say(
          `${waitingSaid(waiting)} Trying again in ${String(pause / 1000)}s.`,
        );
        retry = setTimeout(wake, pause);
      }
      if (refreshDue(refreshed, Date.now())) {
        const read = await Promise.allSettled([
          client.tags.load(),
          client.templates.load(),
        ]);
        if (read.every((one) => one.status === "fulfilled"))
          refreshed = Date.now();
      }
    } catch (error) {
      say(`The drain failed: ${said(error)}`);
      pause = nextPause(pause);
      retry = setTimeout(wake, pause);
    } finally {
      await client.close();
      known = await held(outbox);
    }
  }

  function wake(): void {
    if (running !== undefined) {
      again = true;
      return;
    }
    running = attempt().finally(() => {
      running = undefined;
      if (again) {
        again = false;
        wake();
      }
    });
  }

  let settling: NodeJS.Timeout | undefined;
  const watcher = watching(outbox, () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      void held(outbox).then((now) => {
        if ([...now].some((name) => !known.has(name))) wake();
      });
    }, SETTLE_MS);
  });

  wake();

  await stopped;

  watcher.close();
  clearTimeout(retry);
  clearTimeout(settling);
  await running;
  return EXIT.done;
}
