import { describe, expect, it } from "vitest";

import { fakeDestinationRow } from "#testing/destination";
import type { DestinationKindAdapter } from "#types/api/ports";
import type { CandidatesAnswer, NamingAnswer } from "#types/domain/destination";
import type { CapabilityName, DestinationKindName } from "#types/domain/ids";

import { NotOffered } from "./candidates";
import { destinationRegistry } from "./registry";

const FILESYSTEM = "filesystem" as DestinationKindName;

const answer: CandidatesAnswer = {
  entries: [{ label: "Inbox", value: "inbox" }],
  truncated: false,
};

const named: NamingAnswer = {
  entry: { label: "Reading", value: "reading", durable: "12345" },
};

function adapter(
  offering: { candidates?: boolean; naming?: boolean; probe?: boolean } = {},
): DestinationKindAdapter {
  return {
    name: FILESYSTEM,
    label: "markdown folder",
    unit: "file",
    form: "folder",
    settingsSchema: { type: "object" },
    describe: () => Promise.resolve({ capabilities: [] }),
    deliver: () => Promise.resolve({ kind: "delivered" }),
    ...(offering.candidates === true
      ? { candidates: () => Promise.resolve(answer) }
      : {}),
    ...(offering.naming === true
      ? { naming: () => Promise.resolve(named) }
      : {}),
    ...(offering.probe === true ? { probe: () => Promise.resolve() } : {}),
  };
}

describe("the registry's kinds", () => {
  it("publishes what each adapter says it is, and nothing it does", () => {
    expect(destinationRegistry([adapter()]).kinds()).toEqual([
      {
        name: FILESYSTEM,
        label: "markdown folder",
        unit: "file",
        form: "folder",
        settingsSchema: { type: "object" },
      },
    ]);
  });
});

describe("the registry's candidates dispatch", () => {
  it("forwards to the adapter's own candidates where it has one", async () => {
    const destinations = destinationRegistry([adapter({ candidates: true })]);
    const vault = fakeDestinationRow({ kind: FILESYSTEM });

    await expect(
      destinations.candidates(vault, {
        capability: "create-note" as CapabilityName,
        field: "directory",
      }),
    ).resolves.toEqual(answer);
  });

  it("rejects with NotOffered where the registered adapter has none", async () => {
    const destinations = destinationRegistry([adapter()]);
    const vault = fakeDestinationRow({ kind: FILESYSTEM });

    await expect(
      destinations.candidates(vault, {
        capability: "create-note" as CapabilityName,
        field: "directory",
      }),
    ).rejects.toThrow(NotOffered);
  });
});

describe("the registry's naming dispatch", () => {
  it("forwards to the adapter's own naming where it has one", async () => {
    const destinations = destinationRegistry([adapter({ naming: true })]);
    const vault = fakeDestinationRow({ kind: FILESYSTEM });

    await expect(
      destinations.naming(vault, {
        capability: "create-note" as CapabilityName,
        field: "channel",
        value: "12345",
      }),
    ).resolves.toEqual(named);
  });

  /** A kind whose values are their own names has none, which is the right answer. */
  it("rejects with NotOffered where the registered adapter has none", async () => {
    const destinations = destinationRegistry([adapter()]);
    const vault = fakeDestinationRow({ kind: FILESYSTEM });

    await expect(
      destinations.naming(vault, {
        capability: "create-note" as CapabilityName,
        field: "channel",
        value: "12345",
      }),
    ).rejects.toThrow(NotOffered);
  });
});

describe("the registry's probe dispatch", () => {
  it("forwards to the adapter's own probe where it has one", async () => {
    const destinations = destinationRegistry([adapter({ probe: true })]);

    await expect(
      destinations.probe(fakeDestinationRow({ kind: FILESYSTEM })),
    ).resolves.toBeUndefined();
  });

  it("rejects with NotOffered where the registered adapter has none", async () => {
    const destinations = destinationRegistry([adapter()]);

    await expect(
      destinations.probe(fakeDestinationRow({ kind: FILESYSTEM })),
    ).rejects.toThrow(NotOffered);
  });
});
