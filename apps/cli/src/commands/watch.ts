import { watch as watching } from "node:fs";
import { mkdir, readdir } from "node:fs/promises";
import { join } from "node:path";

import { remaining } from "@notemap/capture";
import type { Client } from "@notemap/client";

import type { Config } from "#config/config";
import { dataDirectory } from "#config/paths";
import { EXIT } from "#system/exit";
import { said } from "#system/io";

import { nextPause, refreshDue } from "./backoff";
import type { Context } from "./context";
import { refusedIn, waitingSaid } from "./drain";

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
 * sends, so what wakes it is a file it has not seen, not any change. Answers
 * 1 where the outbox can no longer be watched, for a service to be restarted.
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
  let current: Client | undefined;
  let again = false;
  let stopping = false;
  let pause: number | undefined;
  let retry: NodeJS.Timeout | undefined;
  let refreshed: number | undefined;
  let lastSaid: string | undefined;

  const say = (line: string) => {
    if (line !== lastSaid) io.err(line);
    lastSaid = line;
  };

  function later(): void {
    pause = nextPause(pause);
    if (!stopping) retry = setTimeout(wake, pause);
  }

  async function attempt(): Promise<void> {
    clearTimeout(retry);
    // Before the drain reads the outbox: what arrives after this wakes the next attempt.
    known = await held(outbox);
    const client = context.open(config);
    current = client;
    try {
      const waiting = await remaining(client);
      if (stopping) return;
      const refused = await refusedIn(context.store());
      if (waiting === 0) {
        pause = undefined;
        say(waitingSaid(0, refused));
      } else {
        later();
        say(
          `${waitingSaid(waiting, refused)} Trying again in ${String((pause ?? 0) / 1000)}s.`,
        );
      }
      // Nothing left waiting is the one sign that the pool answered.
      if (waiting === 0 && refreshDue(refreshed, Date.now())) {
        const read = await Promise.allSettled([
          client.tags.load(),
          client.templates.load(),
        ]);
        if (read.every((one) => one.status === "fulfilled"))
          refreshed = Date.now();
      }
    } catch (error) {
      if (stopping) return;
      say(`The drain failed: ${said(error)}`);
      later();
    } finally {
      current = undefined;
      await client.close();
    }
  }

  function wake(): void {
    if (stopping) return;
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

  let broken: (error: Error) => void = () => undefined;
  const failed = new Promise<Error>((resolve) => (broken = resolve));

  let settling: NodeJS.Timeout | undefined;
  const watcher = watching(outbox, () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      void held(outbox).then((now) => {
        if ([...now].some((name) => !known.has(name))) wake();
      });
    }, SETTLE_MS);
  });
  watcher.on("error", broken);

  wake();

  const error = await Promise.race([stopped.then(() => undefined), failed]);

  stopping = true;
  watcher.close();
  clearTimeout(retry);
  clearTimeout(settling);
  await current?.close();
  await running;
  clearTimeout(retry);
  if (error === undefined) return EXIT.done;
  say(`The outbox can no longer be watched: ${said(error)}`);
  return EXIT.nothing;
}
