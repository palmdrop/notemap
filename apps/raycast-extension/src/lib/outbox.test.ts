import { describe, expect, it } from "vitest";

import { waitingSaid } from "./outbox";

describe("the drain command's subtitle", () => {
  it("says how many are waiting", () => {
    expect(waitingSaid(3)).toBe("3 waiting to send");
  });

  it("is cleared where nothing waits", () => {
    expect(waitingSaid(0)).toBeNull();
  });
});
