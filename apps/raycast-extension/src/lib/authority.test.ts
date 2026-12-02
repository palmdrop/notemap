import { describe, expect, it, vi } from "vitest";

import { trusting } from "./authority";

describe("trusting a certificate authority", () => {
  it("adds the file to the roots already trusted", () => {
    const trust = vi.fn();

    trusting(
      "/ca.pem",
      () => "PEM",
      trust,
      () => ["root"],
    );

    expect(trust).toHaveBeenCalledWith(["root", "PEM"]);
  });

  it.each([undefined, ""])("does nothing for %j", (path) => {
    const trust = vi.fn();

    trusting(
      path,
      () => "PEM",
      trust,
      () => ["root"],
    );

    expect(trust).not.toHaveBeenCalled();
  });
});
