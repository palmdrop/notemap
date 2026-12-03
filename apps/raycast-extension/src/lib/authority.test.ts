import { describe, expect, it, vi } from "vitest";

import { trusting } from "./authority";

const PEM = "-----BEGIN CERTIFICATE-----\nMII\n-----END CERTIFICATE-----";

const unread = () => {
  throw new Error("ENOENT: no such file or directory");
};

describe("trusting a certificate authority", () => {
  it("adds the file to the roots already trusted", () => {
    const trust = vi.fn();
    const failed = vi.fn();

    trusting(
      "/ca.pem",
      failed,
      () => PEM,
      trust,
      () => ["root"],
    );

    expect(trust).toHaveBeenCalledWith(["root", PEM]);
    expect(failed).not.toHaveBeenCalled();
  });

  it.each([undefined, ""])("does nothing for %j", (path) => {
    const trust = vi.fn();

    trusting(
      path,
      vi.fn(),
      () => PEM,
      trust,
      () => ["root"],
    );

    expect(trust).not.toHaveBeenCalled();
  });

  it("hands over a file it cannot read, and leaves the roots alone", () => {
    const trust = vi.fn();
    const failed = vi.fn();

    trusting("/missing.pem", failed, unread, trust, () => ["root"]);

    expect(failed).toHaveBeenCalledWith(
      "/missing.pem",
      new Error("ENOENT: no such file or directory"),
    );
    expect(trust).not.toHaveBeenCalled();
  });

  it("hands over a file with no certificate in it, and leaves the roots alone", () => {
    const trust = vi.fn();
    const failed = vi.fn();

    trusting(
      "/ca.pem",
      failed,
      () => "not a certificate",
      trust,
      () => ["root"],
    );

    expect(failed).toHaveBeenCalledWith(
      "/ca.pem",
      new Error("No certificate in /ca.pem"),
    );
    expect(trust).not.toHaveBeenCalled();
  });

  it("hands over a certificate Node cannot decode", () => {
    const failed = vi.fn();
    const refused = new Error("bad base64 decode");

    trusting(
      "/ca.pem",
      failed,
      () => "-----BEGIN CERTIFICATE-----",
      () => {
        throw refused;
      },
      () => ["root"],
    );

    expect(failed).toHaveBeenCalledWith("/ca.pem", refused);
  });
});
