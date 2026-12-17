import { Rejected } from "@notemap/core";
import { describe, expect, it } from "vitest";

import { Refused, Unreachable } from "../errors";
import { delivery } from "../testing";
import { deliverThrough, previewThrough } from "./deliver";
import type { Located, Medium } from "./medium";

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
