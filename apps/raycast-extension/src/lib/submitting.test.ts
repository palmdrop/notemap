import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Client, Drained } from "@notemap/client";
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
  readonly capture?: () => Promise<{
    readonly item: { readonly id: string };
    readonly operation: string;
  }>;
  /** How many operations are still waiting, its own or not. */
  readonly waiting?: number;
  /** How the capture's own operation left the outbox; landed unless a test says. */
  readonly drained?: () => Promise<Drained>;
};

/** What the form did, in the order it did it, which is half of what is asserted here. */
type Watched = {
  readonly form: Form;
  readonly done: readonly string[];
  readonly said: readonly [string, string][];
  /** What each capture was asked to carry. */
  readonly captures: readonly unknown[];
};

function watching(answers: Answers = {}): Watched {
  const done: string[] = [];
  const said: [string, string][] = [];
  const captures: unknown[] = [];

  const client = {
    attach: () => Promise.resolve("asset-1"),
    capture: (input: unknown) => {
      captures.push(input);
      return (
        answers.capture ??
        (() => Promise.resolve({ item: { id: "item-1" }, operation: "op-1" }))
      )();
    },
    detach: () => Promise.resolve(),
    drain: () => Promise.resolve(),
    drained: answers.drained ?? (() => Promise.resolve({ kind: "landed" })),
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
  it("says the pool has it once its own capture has landed", async () => {
    const watched = watching();

    await submitting(watched.form, typed({ files: [await aFile("shot.png")] }));

    // Closed before the line that leaves the form: leaving ends the process.
    expect(watched.done[0]).toBe("closed");
    expect(watched.done[1]).toBe("Captured — a note");
    expect(watched.said).toEqual([]);
  });

  it("says the pool has it while something else is still waiting", async () => {
    const watched = watching({ waiting: 1 });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe("Captured — a note");
  });

  it("says the pool refused it, and why, rather than that it has it", async () => {
    const watched = watching({
      drained: () =>
        Promise.resolve({ kind: "refused", failure: "payload-invalid" }),
    });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe("Refused — payload-invalid");
  });

  it("says the note where the pool refused it without a reason", async () => {
    const watched = watching({
      drained: () => Promise.resolve({ kind: "refused" }),
    });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe("Refused — a note");
  });

  it("says it was dropped where it left without being sent", async () => {
    const watched = watching({
      drained: () => Promise.resolve({ kind: "dropped" }),
    });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe("Dropped before it was sent — a note");
  });

  it("names the file of a capture that is only an attachment", async () => {
    const watched = watching();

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
    const watched = watching({ drained: () => new Promise(() => undefined) });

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

  it("says why it waits where something threw after the capture was held", async () => {
    const reported = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const failure = new Error("the drain went nowhere");
    const watched = watching({ drained: () => Promise.reject(failure) });

    await submitting(watched.form, typed());

    expect(watched.done).toEqual([
      "closed",
      "Waiting to send — the drain went nowhere",
    ]);
    expect(reported).toHaveBeenCalledWith(failure);
  });

  it("captures with the tags it was picked and the tags that were typed, once each", async () => {
    const watched = watching();

    await submitting(
      watched.form,
      typed({ tags: ["reading"], newTags: "later, reading" }),
    );

    expect(watched.captures).toMatchObject([{ tags: ["reading", "later"] }]);
  });

  it("names the note where what threw says nothing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const watched = watching({ drained: () => Promise.reject(new Error("")) });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe("Waiting to send — a note");
  });

  it("keeps a long reason to a line", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const watched = watching({
      drained: () => Promise.reject(new Error(`${"a".repeat(80)}\nmore`)),
    });

    await submitting(watched.form, typed());

    expect(watched.done[1]).toBe(`Waiting to send — ${"a".repeat(59)}…`);
  });

  it("says the note is short enough to read in a line", async () => {
    const watched = watching();

    await submitting(watched.form, typed({ text: `${"a".repeat(80)}\nmore` }));

    expect(watched.done[1]).toBe(`Captured — ${"a".repeat(59)}…`);
  });
});
