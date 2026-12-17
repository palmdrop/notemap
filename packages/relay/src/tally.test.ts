import { capturedLog } from "@notemap/log/testing";
import { describe, expect, it } from "vitest";

import { PoolRefused, PoolUnreachable } from "#pool/pool";
import { relayCounted, zeroTally, type Tally } from "./tally";
import type { Landed, Relay, Relayed } from "./types";

function one(id: string): Relayed {
  return {
    sourceItemId: id,
    version: "1",
    capturedAt: "2026-09-04T14:23:05Z",
    text: id,
    tags: [],
    attachments: [],
  };
}

function landing(answers: Record<string, Landed["kind"] | Error>): Relay {
  return {
    assetIdFor: () => "an-asset",
    relay: (relayed: Relayed) => {
      const answer = answers[relayed.sourceItemId] ?? "captured";
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve({
            kind: answer,
            item: `item-${relayed.sourceItemId}`,
          });
    },
  };
}

async function counting(
  ids: readonly (string | undefined)[],
  into: Relay,
  log = capturedLog(),
): Promise<Tally> {
  const tally = zeroTally();
  for (const id of ids) {
    await relayCounted(into, () => (id === undefined ? undefined : one(id)), {
      tally,
      log: log.log,
      what: "memo",
      about: { memo: `memos/${id ?? "empty"}` },
    });
  }
  return tally;
}

describe("relaying one upstream thing and counting it", () => {
  it("counts what each came to", async () => {
    const tally = await counting(
      ["a", "b", "c", "d", "e"],
      landing({
        a: "captured",
        b: "already-captured",
        c: "amended",
        d: "revised",
        e: "continued",
      }),
    );

    expect(tally).toEqual({
      read: 5,
      captured: 1,
      unchanged: 1,
      amended: 1,
      revised: 1,
      continued: 1,
      empty: 0,
      failed: 0,
    });
  });

  it("answers what it landed as, and nothing for what was not relayed", async () => {
    const tally = zeroTally();
    const log = capturedLog().log;
    const into = landing({ a: "amended", b: new Error("no") });

    const counting = { tally, log, what: "memo", about: {} };
    expect(await relayCounted(into, () => one("a"), counting)).toEqual({
      kind: "amended",
      item: "item-a",
    });
    expect(await relayCounted(into, () => one("b"), counting)).toBeUndefined();
    expect(await relayCounted(into, () => undefined, counting)).toBeUndefined();
  });

  it("counts one with nothing in it as empty, and asks the pool nothing", async () => {
    const asked: string[] = [];
    const tally = await counting([undefined, "b"], {
      assetIdFor: () => "an-asset",
      relay: (relayed) => {
        asked.push(relayed.sourceItemId);
        return Promise.resolve({ kind: "captured", item: "item" });
      },
    });

    expect(tally).toMatchObject({ read: 2, captured: 1, empty: 1, failed: 0 });
    expect(asked).toEqual(["b"]);
  });

  it("carries on past one it could not relay, and says which in the caller's words", async () => {
    const log = capturedLog();

    const tally = await counting(
      ["a", "b", "c"],
      landing({ b: new Error("the pool refused it") }),
      log,
    );

    expect(tally).toMatchObject({ read: 3, captured: 2, failed: 1 });
    expect(log.lines().filter((line) => line.startsWith("WARN"))).toEqual([
      'WARN could not relay a memo memo=memos/b because="the pool refused it"',
    ]);
    expect(log.lines().filter((line) => line.startsWith("DEBUG"))).toEqual([
      "DEBUG relayed a memo memo=memos/a item=item-a landed=captured",
      "DEBUG relayed a memo memo=memos/c item=item-c landed=captured",
    ]);
  });

  it("counts one that could not even be read as failed", async () => {
    const tally = zeroTally();

    await relayCounted(
      landing({}),
      () => {
        throw new Error("unreadable");
      },
      { tally, log: capturedLog().log, what: "memo", about: {} },
    );

    expect(tally).toMatchObject({ read: 1, failed: 1 });
  });

  it("throws where it was the pool that failed, and says nothing itself", async () => {
    const log = capturedLog();
    const gone = new PoolUnreachable("/v1/captures", new Error("refused"));
    const shut = new PoolRefused(401, "unauthorized", "/v1/captures");

    await expect(counting(["a"], landing({ a: gone }), log)).rejects.toBe(gone);
    await expect(counting(["a"], landing({ a: shut }), log)).rejects.toBe(shut);

    expect(log.lines().filter((line) => line.startsWith("WARN"))).toEqual([]);
  });
});
