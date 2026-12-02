import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Client } from "@notemap/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { submitting, type Form, type Values } from "./submitting";

let directory = "";

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "notemap-raycast-"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});

type Answers = {
  readonly capture?: () => Promise<{ readonly id: string }>;
  readonly tag?: () => Promise<void>;
  /** How many operations are still waiting when the form asks. */
  readonly waiting?: number;
  readonly drain?: () => Promise<void>;
};

/** What the form did, in the order it did it, which is half of what is asserted here. */
type Watched = {
  readonly form: Form;
  readonly done: readonly string[];
  readonly said: readonly [string, string][];
  readonly tagged: readonly string[];
  /** What each capture was asked to carry. */
  readonly captures: readonly unknown[];
};

function watching(answers: Answers = {}): Watched {
  const done: string[] = [];
  const said: [string, string][] = [];
  const tagged: string[] = [];
  const captures: unknown[] = [];

  const client = {
    attach: () => Promise.resolve("asset-1"),
    capture: (input: unknown) => {
      captures.push(input);
      return (answers.capture ?? (() => Promise.resolve({ id: "item-1" })))();
    },
    tag: (_item: string, tag: string) => {
      tagged.push(tag);
      return (answers.tag ?? (() => Promise.resolve()))();
    },
    detach: () => Promise.resolve(),
    drain: answers.drain ?? (() => Promise.resolve()),
    waiting: {
      subscribe: (to: (count: number) => void) => {
        to(answers.waiting ?? 0);
        return { unsubscribe: () => undefined };
      },
    },
    close: () => {
      done.push("closed");
      return Promise.resolve();
    },
  } as unknown as Client;

  return {
    done,
    said,
    tagged,
    captures,
    form: {
      open: () => client,
      failing: (title, message) => {
        said.push([title, message]);
      },
      leaving: (line) => {
        done.push(line);
        return Promise.resolve();
      },
      // Short enough that a test waiting it out is not a test anybody waits for.
      settleMs: 20,
    },
  };
}

async function aFile(name: string): Promise<string> {
  const path = join(directory, name);
  await writeFile(path, "bytes");
  return path;
}

const typed = (values: Partial<Values> = {}): Values => ({
  text: "a note",
  tags: [],
  newTags: "",
  files: [],
  ...values,
});

describe("what the capture form does with what it holds", () => {
  it("says the pool has it, once nothing is left waiting", async () => {
    const watched = watching({ waiting: 0 });

    await submitting(watched.form, typed({ files: [await aFile("shot.png")] }));

    // Closed before the line that leaves the form: leaving ends the process.
    expect(watched.done[0]).toBe("closed");
    expect(watched.done[1]).toBe("Captured — a note");
    expect(watched.said).toEqual([]);
  });

  it("names the file of a capture that is only an attachment", async () => {
    const watched = watching({ waiting: 0 });

    await submitting(
      watched.form,
      typed({ text: "", files: [await aFile("shot.png")] }),
    );

    expect(watched.captures).toEqual([
      { channel: "raycast", text: "", assets: ["asset-1"] },
    ]);
    expect(watched.done[1]).toBe("Captured — shot.png");
  });

  it("says it is waiting to send where the pool did not answer in time", async () => {
    const watched = watching({ waiting: 1 });

    await submitting(watched.form, typed());

    expect(watched.done).toContain("Waiting to send — a note");
  });

  it("stays on the form where nothing was captured, saying why", async () => {
    const watched = watching({
      capture: () => Promise.reject(new Error("the store would not write")),
    });

    await submitting(watched.form, typed());

    expect(watched.said).toEqual([
      ["Nothing was captured", "the store would not write"],
    ]);
    // Nothing left the form, so the words are still there to try again with.
    expect(watched.done).toEqual(["closed"]);
  });

  it("says why a capture was made only in part where a tag could not be applied", async () => {
    const reported = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const failure = new Error("no such tag");
    const watched = watching({ tag: () => Promise.reject(failure) });

    await submitting(watched.form, typed({ tags: ["reading"] }));

    expect(watched.done[0]).toBe("closed");
    expect(watched.done[1]).toBe("Captured, but not all of it — no such tag");
    expect(reported).toHaveBeenCalledWith(failure);
  });

  it("names the note instead where the error says nothing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const watched = watching({ tag: () => Promise.reject(new Error("")) });

    await submitting(watched.form, typed({ tags: ["reading"] }));

    expect(watched.done[1]).toBe("Captured, but not all of it — a note");
  });

  it("keeps a long reason to a line", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const watched = watching({
      tag: () => Promise.reject(new Error(`${"a".repeat(80)}\nmore`)),
    });

    await submitting(watched.form, typed({ tags: ["reading"] }));

    expect(watched.done[1]).toBe(
      `Captured, but not all of it — ${"a".repeat(59)}…`,
    );
  });

  it("gives a partial capture the chance to land before closing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    let drained = false;
    const watched = watching({
      waiting: 1,
      tag: () => Promise.reject(new Error("no such tag")),
      drain: () => {
        drained = true;
        return Promise.resolve();
      },
    });

    await submitting(watched.form, typed({ tags: ["reading"] }));

    expect(drained).toBe(true);
    expect(watched.done).toEqual([
      "closed",
      "Captured, but not all of it — no such tag",
    ]);
  });

  it("says what threw where the capture landed and something after it threw", async () => {
    const reported = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const failure = new Error("the drain went nowhere");
    const watched = watching({
      waiting: 0,
      // What `landing` asks of a client that is already closing.
      drain: () => Promise.reject(failure),
    });

    await submitting(watched.form, typed());

    expect(watched.done).toEqual([
      "closed",
      "Captured, but not all of it — the drain went nowhere",
    ]);
    expect(reported).toHaveBeenCalledWith(failure);
  });

  it("applies the tags it was picked and the tags that were typed, once each", async () => {
    const watched = watching();

    await submitting(
      watched.form,
      typed({ tags: ["reading"], newTags: "later, reading" }),
    );

    expect(watched.tagged).toEqual(["reading", "later"]);
  });

  it("says the note is short enough to read in a line", async () => {
    const watched = watching({ waiting: 0 });

    await submitting(watched.form, typed({ text: `${"a".repeat(80)}\nmore` }));

    expect(watched.done[1]).toBe(`Captured — ${"a".repeat(59)}…`);
  });
});
