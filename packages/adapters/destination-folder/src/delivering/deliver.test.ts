import { Rejected } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { Refused, Unreachable } from "../errors";
import { bytes, deliveredAsset, delivery } from "../testing";
import { deliverThrough, previewThrough } from "./deliver";
import type { Located, Medium } from "./medium";
import { TRIES } from "./notes";

/** A medium whose every look fails with `cause`. */
function failing(cause: Error): Medium<Located, never> {
  const fail = () => Promise.reject(cause);
  return {
    locate: (target) => Promise.resolve({ relative: target }),
    child: (folder, name) => ({ relative: `${folder.relative}/${name}` }),
    parent: (path) => path,
    look: fail,
    read: fail,
    open: fail,
    create: fail,
    replace: fail,
  };
}

const create = delivery({ arguments: { directory: "", filename: "a.md" } });

describe("what a medium's failure means", () => {
  it("is unreachable where the medium says a later attempt may differ", async () => {
    expect(
      await deliverThrough(
        failing(new Unreachable("asleep")),
        { renderers: {} },
        create,
      ),
    ).toEqual({ kind: "unreachable", detail: "asleep" });
  });

  it("is rejected where the medium refused, or failed in a way it did not sort", async () => {
    for (const cause of [new Refused("no"), new Error("odd")]) {
      expect(
        await deliverThrough(failing(cause), { renderers: {} }, create),
      ).toEqual({ kind: "rejected", detail: cause.message });
    }
  });

  it("throws a preview's unreachable as it came, and only a refusal as Rejected", async () => {
    await expect(
      previewThrough(failing(new Refused("no")), { renderers: {} }, create),
    ).rejects.toThrow(Rejected);

    const asleep = new Unreachable("asleep");
    await expect(
      previewThrough(failing(asleep), { renderers: {} }, create),
    ).rejects.toBe(asleep);
  });
});

/** A note somebody else writes between every read and write this medium is asked for. */
function contended(): Medium<Located, number> & { reads: () => number } {
  let reads = 0;
  return {
    locate: (target) => Promise.resolve({ relative: target }),
    child: (folder, name) => ({ relative: `${folder.relative}/${name}` }),
    parent: (path) => ({
      relative: path.relative.split("/").slice(0, -1).join("/"),
    }),
    look: () => Promise.resolve({ kind: "file" }),
    read: () => {
      reads += 1;
      return Promise.resolve({ text: "theirs\n", version: reads });
    },
    open: () => Promise.resolve(undefined),
    create: () => Promise.resolve("written"),
    replace: () => Promise.resolve("changed"),
    reads: () => reads,
  };
}

describe("a note somebody else keeps writing", () => {
  it("is read again a few times in the attempt, then left to the runner, the assets placed once", async () => {
    const medium = contended();
    const photo = deliveredAsset("photo", "photo.png", bytes("PNG"));

    const outcome = await deliverThrough(
      medium,
      { renderers: {} },
      delivery({
        capability: "append",
        arguments: { path: "daily.md" },
        assets: [photo],
      }),
    );

    expect(outcome).toEqual({
      kind: "unreachable",
      detail: `daily.md was written by somebody else during each of ${String(TRIES)} tries`,
    });
    expect(medium.reads()).toBe(TRIES);
    expect(photo.opens()).toBe(1);
  });
});
