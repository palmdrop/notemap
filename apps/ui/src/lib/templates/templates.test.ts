import type { RoutingTemplate } from "@notemap/client";
import { describe, expect, it, vi } from "vitest";

import { offerable } from "./templates";

vi.mock("../client/client", () => import("$testing/pool"));

const template = (id: string, triggerTag?: string): RoutingTemplate =>
  ({
    id,
    name: id,
    destination: "vault",
    capability: "create",
    arguments: {},
    folder: "create",
    fired: { records: 0 },
    ...(triggerTag === undefined ? {} : { triggerTag }),
  }) as RoutingTemplate;

describe("the tags a chooser offers", () => {
  it("keeps what is in use in the pool's order, and adds unused trigger tags after it", () => {
    expect(
      offerable(
        ["kind/quote", "route/daily"],
        [
          template("research", "route/research"),
          template("daily", "route/daily"),
          template("plain"),
          template("reading", "route/reading"),
        ],
      ),
    ).toEqual(["kind/quote", "route/daily", "route/research", "route/reading"]);
  });
});
