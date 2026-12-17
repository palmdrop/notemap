import { describe, expect, it } from "vitest";
import { drained } from "@notemap/http/testing";

import { notThisItem, poolAt } from "#pool/pool";
import { AttachmentUnreadable, place } from "./assets";
import type { Attachment } from "./types";

const NAMESPACE = "0198f0c2-0000-7000-8000-0000000000aa";

/** A pool that has no asset yet and reads an upload's body as Node's `fetch` does. */
const pool = poolAt({
  url: "http://pool.test",
  token: "t",
  fetch: async (_input, init) => {
    if (init?.method !== "PUT") return Response.json({}, { status: 404 });
    try {
      await drained(init.body);
    } catch (cause) {
      throw new TypeError("fetch failed", { cause });
    }
    return Response.json({ id: "a-1" });
  },
});

function breaking(): Attachment {
  let given = 0;
  return {
    id: "upstream-1",
    filename: "a.png",
    mime: "image/png",
    open: () =>
      Promise.resolve(
        new ReadableStream<Uint8Array>({
          pull: (into) => {
            if (given++ === 0) into.enqueue(new Uint8Array([1]));
            else into.error(new Error("upstream went away"));
          },
        }),
      ),
  };
}

describe("an attachment upstream stops giving partway", () => {
  it("is the item's failure, not the pool's", async () => {
    const thrown: unknown = await place(pool, NAMESPACE, [breaking()]).catch(
      (cause: unknown) => cause,
    );

    expect(thrown).toBeInstanceOf(AttachmentUnreadable);
    expect(notThisItem(thrown)).toBe(false);
  });
});
