import { expect, test } from "vitest";

import type { Action } from "@notemap/client";

import { arrivalOf, endingOf, firingOf, noticeOf } from "./action-log";
import { amendedKey } from "../routing/routing";

const reading = {
  nameOf: (id: string) => (id === "vault" ? "Vault" : "a destination"),
  about: (item: string) => `/log?item=${item}`,
};

function anAction(kind: string, detail: Record<string, unknown>): Action {
  return {
    id: "a1",
    kind,
    subject: "one",
    by: { kind: "notemap" },
    at: "2026-09-03T10:00:00.000Z",
    detail,
  } as Action;
}

test("a landing says where it went", () => {
  const said = noticeOf(
    anAction("routed", {
      record: "r1",
      destination: "vault",
      capability: "append",
      pointer: "notes/daily.md",
    }),
    reading,
  );

  expect(said?.what).toBe("routed");
  expect(said?.subject).toBe("Vault");
  expect(said?.why).toBe("notes/daily.md");
  expect(said?.alarm).toBeUndefined();
});

/** The same fact the shell already reported when the gesture was made. */
test("a landing is keyed by its record, so it is said once", () => {
  const said = noticeOf(anAction("routed", { record: "r1" }), reading);

  expect(said?.key).toBe("record:r1");
});

/** The pool will try again, so it is not over and is not said as a failure. */
test("a delivery the pool will try again says it is retrying, without the accent", () => {
  const said = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      attempt: 2,
      failure: { code: "unreachable", detail: "the vault is not mounted" },
    }),
    reading,
  );

  expect(said?.what).toBe("retrying: the vault is not mounted");
  expect(said?.why).toBe("Vault, unreachable");
  expect(said?.alarm).toBeUndefined();
  // One thing went wrong, however many attempts the pool wrote for it.
  expect(said?.key).toBe("failed:r1");
});

/** Nothing was attempted, so the pool tries again, as it does a destination out of reach. */
test("a delivery that could not be prepared says it is retrying, and leaves its route in flight", () => {
  const unprepared = (more: Record<string, unknown>) =>
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      attempt: 1,
      failure: { code: "delivery-unprepared", detail: "the store was busy" },
      ...more,
    });

  for (const entry of [unprepared({}), unprepared({ retrying: true })]) {
    const said = noticeOf(entry, reading);
    expect(said?.what).toBe("retrying: the store was busy");
    expect(said?.alarm).toBeUndefined();
    expect(said?.strip).toBeUndefined();
    expect(firingOf(entry, reading)).toEqual({ retrying: "r1" });
    expect(endingOf(entry)).toEqual({ record: "r1" });
  }
});

/** The pool said it gave up, so the code it would have retried is the last word. */
test("a delivery whose attempts ran out is not delivered, and ends its route", () => {
  const entry = anAction("delivery-failed", {
    record: "r1",
    destination: "vault",
    attempt: 5,
    failure: { code: "unreachable", detail: "ECONNREFUSED" },
    retrying: false,
  });

  expect(noticeOf(entry, reading)).toMatchObject({
    what: "Not delivered to",
    subject: "Vault",
    why: "ECONNREFUSED, back in the queue",
    alarm: true,
    strip: true,
  });
  expect(firingOf(entry, reading)).toEqual({ closed: "r1" });
  expect(endingOf(entry)).toEqual({ record: "r1", ending: "failed" });
});

/** A rejection the pool says it will try again is not over either. */
test("a failure the pool says it will try again is retrying whatever its code", () => {
  const entry = anAction("delivery-failed", {
    record: "r1",
    destination: "vault",
    failure: { code: "rejected-by-destination", detail: "busy" },
    retrying: true,
  });

  expect(noticeOf(entry, reading)?.what).toBe("retrying: busy");
  expect(firingOf(entry, reading)).toEqual({ retrying: "r1" });
});

/** The line has room for a few words: what happened, in the destination's own words. */
test("a delivery refused says why on the line, and the rest in the panel", () => {
  const said = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      attempt: 1,
      failure: {
        code: "rejected-by-destination",
        detail: "taken.md is already there",
      },
    }),
    reading,
  );

  expect(said?.what).toBe("Rejected by");
  expect(said?.subject).toBe("Vault");
  expect(said?.why).toBe("taken.md is already there, back in the queue");
  expect(said?.alarm).toBe(true);
  // Turned down after its window: the one thing that interrupts.
  expect(said?.strip).toBe(true);
});

test("a failure the destination gave no words for names where it was going", () => {
  const said = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      failure: { code: "delivery-outcome-unknown" },
    }),
    reading,
  );

  // Nobody knows whether it arrived, so nobody turned it down.
  expect(said?.what).toBe("Not delivered to");
  expect(said?.subject).toBe("Vault");
  expect(said?.why).toBe("delivery-outcome-unknown, back in the queue");
});

/**
 * The failure it ends is the one notice that said why, so giving up takes its
 * place and keeps its reason rather than leaving it behind or losing it.
 */
test("a delivery given up on keeps its reason and takes the failure's place", () => {
  const failed = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      attempt: 5,
      failure: { code: "unreachable", detail: "still not mounted" },
      retrying: false,
    }),
    reading,
  );
  const abandoned = noticeOf(
    anAction("work-abandoned", {
      work: "delivery",
      record: "r1",
      destination: "vault",
      attempt: 5,
      failure: { code: "unreachable", detail: "still not mounted" },
    }),
    reading,
  );

  expect(abandoned?.what).toBe("Not delivered to");
  expect(abandoned?.subject).toBe("Vault");
  expect(abandoned?.why).toBe("still not mounted, back in the queue");
  expect(abandoned?.alarm).toBe(true);
  expect(abandoned?.strip).toBe(true);
  // The last failure already said it, so the abandon restates it in its place.
  expect(failed).toMatchObject({
    what: abandoned?.what,
    subject: abandoned?.subject,
    why: abandoned?.why,
    strip: true,
  });
  expect(abandoned?.only).toBe(failed?.only);
  expect(abandoned?.only).toBe("delivery:r1");
});

/** Giving up on a rejection is the same rejection, and the popup keeps saying so. */
test("a rejection followed by its abandon still reads as rejected, with the reason", () => {
  const failure = {
    code: "rejected-by-destination",
    detail: "taken.md is already there",
  };
  const said = (kind: string, more: Record<string, unknown>) =>
    noticeOf(
      anAction(kind, { record: "r1", destination: "vault", failure, ...more }),
      reading,
    );

  const failed = said("delivery-failed", { attempt: 1, retrying: false });
  const abandoned = said("work-abandoned", { work: "delivery", attempt: 1 });

  expect(abandoned).toMatchObject({
    what: "Rejected by",
    subject: "Vault",
    why: "taken.md is already there, back in the queue",
    alarm: true,
    strip: true,
    only: failed?.only,
  });
  expect(failed?.what).toBe("Rejected by");
});

test("a fired delivery given up on names the template the tag applied", () => {
  const said = noticeOf(
    anAction("work-abandoned", {
      work: "delivery",
      record: "r1",
      destination: "vault",
      template: "t1",
      firedByTag: true,
      failure: { code: "rejected-by-destination" },
    }),
    { ...reading, templateOf: () => "Research links" },
  );

  expect(said?.what).toBe("Rejected by");
  expect(said?.subject).toBe("Research links");
  expect(said?.why).toBe("rejected-by-destination, back in the queue");
});

test("work given up on that was about no record says what work and why", () => {
  const said = noticeOf(
    anAction("work-abandoned", {
      work: "mirror-write",
      failure: { code: "io", detail: "disk full" },
    }),
    reading,
  );

  expect(said?.what).toBe("mirror-write failed: disk full");
  expect(said?.why).toBe("io");
  expect(said?.only).toBeUndefined();
});

const fired = {
  record: "r1",
  template: "t1",
  name: "Research links",
  destination: "vault",
  capability: "create",
  tag: "route/research",
};

test("a landing from a tag names the template the tag applied", () => {
  const said = noticeOf(anAction("routed", { ...fired, firedByTag: true }), {
    ...reading,
    templateOf: () => "Research links",
  });

  expect(said?.what).toBe("routed");
  expect(said?.subject).toBe("Research links");
  expect(said?.alarm).toBeUndefined();
});

test("a fired delivery that failed is one run with its record, as any other", () => {
  const said = noticeOf(
    anAction("delivery-failed", {
      ...fired,
      firedByTag: true,
      attempt: 1,
      failure: {
        code: "rejected-by-destination",
        detail: "research/ is missing",
      },
    }),
    reading,
  );

  expect(said?.only).toBe("delivery:r1");
  expect(said?.alarm).toBe(true);
});

test("a hand-made delivery that failed is one run with its record", () => {
  const said = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      destination: "vault",
      attempt: 1,
      failure: { code: "unreachable", detail: "not mounted" },
    }),
    reading,
  );

  expect(said?.only).toBe("delivery:r1");
});

test("a cancellation says what it gave back", () => {
  const said = noticeOf(
    anAction("delivery-cancelled", {
      record: "r1",
      template: "t1",
      firedByTag: true,
      tag: "route/research",
    }),
    reading,
  );

  expect(said?.what).toBe("routing cancelled");
  expect(said?.why).toBe("route/research taken back");
  // A confirmation rather than something to act on: it goes on its own.
  expect(said?.alarm).toBeUndefined();
});

test("a mark made by hand and taken back is said as undone, not as a routing cancelled", () => {
  const said = noticeOf(
    anAction("delivery-cancelled", { record: "r1", target: "user" }),
    reading,
  );

  expect(said?.what).toBe("manual mark undone");
  expect(said?.only).toBeUndefined();
});

test("a withdrawal made elsewhere says where and what it took back", () => {
  const said = noticeOf(
    anAction("delivery-withdrawn", {
      record: "r1",
      destination: "vault",
      tag: "route/research",
    }),
    reading,
  );

  expect(said?.what).toBe("routing withdrawn");
  expect(said?.why).toBe("route/research taken back");
  expect(said?.key).toBe("withdrawn:r1");
});

test("a reinstate says the tag went back", () => {
  const said = noticeOf(
    anAction("delivery-reinstated", { record: "r1", tag: "route/research" }),
    reading,
  );

  expect(said?.what).toBe("routing reinstated");
  expect(said?.why).toBe("route/research put back");
});

test("an amend made elsewhere says where the mark went now, keyed by what it says", () => {
  const amended = noticeOf(
    anAction("mark-amended", {
      record: "r1",
      place: { destination: "vault" },
      note: "margins",
      was: { place: { words: "obsidian" } },
    }),
    reading,
  );
  const byHand = noticeOf(
    anAction("mark-amended", { record: "r1", was: { note: "margins" } }),
    reading,
  );

  expect(amended).toMatchObject({
    what: "manual amended",
    subject: "Vault",
    why: "margins",
    key: amendedKey("r1", { place: { destination: "vault" }, note: "margins" }),
  });
  expect(byHand?.subject).toBe("by hand");
  expect(byHand?.key).not.toBe(amended?.key);
});

test("everything else the log holds stays in the log", () => {
  expect(noticeOf(anAction("captured", {}), reading)).toBeUndefined();
  expect(noticeOf(anAction("tagged", {}), reading)).toBeUndefined();
  expect(noticeOf(anAction("purged", {}), reading)).toBeUndefined();
  expect(
    noticeOf(anAction("destination-deleted", {}), reading),
  ).toBeUndefined();
});

test("a notice about an item leads to the whole of it", () => {
  const raised = noticeOf(
    anAction("delivery-failed", {
      record: "r1",
      failure: { code: "rejected-by-destination" },
    }),
    reading,
  );

  expect(raised?.href).toBe("/log?item=one");
});

test("work about nothing in particular leads nowhere in particular", () => {
  const raised = noticeOf(
    {
      ...anAction("work-failed", { work: "mirror-write" }),
      subject: undefined,
    },
    reading,
  );

  expect(raised?.href).toBeUndefined();
});

const withTemplates = {
  ...reading,
  templateOf: (id: string) => (id === "t1" ? "Research" : "a template"),
};

test("a landing from a tag names the template rather than the destination", () => {
  const landed = noticeOf(
    anAction("routed", {
      record: "r1",
      template: "t1",
      firedByTag: true,
      destination: "vault",
    }),
    withTemplates,
  );

  expect(landed?.what).toBe("routed");
  expect(landed?.subject).toBe("Research");
  // Nothing is left to call off, so it lingers like any confirmation.
  expect(landed?.alarm).toBeUndefined();
  expect(landed?.offer).toBeUndefined();
});

test("a template a person took themselves lands as an ordinary route", () => {
  const said = noticeOf(
    anAction("routed", {
      record: "r1",
      template: "t1",
      firedByTag: false,
      destination: "vault",
    }),
    withTemplates,
  );

  expect(said?.what).toBe("routed");
  expect(said?.subject).toBe("Vault");
  expect(said?.alarm).toBeUndefined();
  expect(said?.only).toBeUndefined();
});

/** A firing has not happened yet, so it is work in flight and not a notice. */
test("a fired template is not a notice", () => {
  expect(
    noticeOf(anAction("template-fired", fired), withTemplates),
  ).toBeUndefined();
});

test("a fired template opens a firing, named for the template, with its window", () => {
  const said = firingOf(
    anAction("template-fired", {
      ...fired,
      until: "2026-09-03T10:00:15.000Z",
    }),
    withTemplates,
  );

  expect(said).toEqual({
    opened: {
      record: "r1",
      item: "one",
      name: "Research",
      to: "Vault",
      href: "/log?item=one",
      until: Date.parse("2026-09-03T10:00:15.000Z"),
    },
  });
});

test("a firing says where the values its template asked for put the item", () => {
  const said = firingOf(
    anAction("template-fired", { ...fired, arguments: { heading: "Next" } }),
    {
      ...withTemplates,
      whereOf: (template, values) =>
        template === "t1" ? `under ${String(values["heading"])}` : undefined,
    },
  );

  expect(said).toMatchObject({ opened: { where: "under Next" } });
});

test("a firing the shell has no template for is named by the entry", () => {
  const said = firingOf(anAction("template-fired", fired), reading);

  expect(said).toMatchObject({ opened: { name: "Research links" } });
  expect(said).not.toHaveProperty("opened.until");
});

test("every way a route ends closes its firing", () => {
  for (const kind of [
    "routed",
    "delivery-failed",
    "work-abandoned",
    "delivery-cancelled",
  ]) {
    expect(firingOf(anAction(kind, { record: "r1" }), reading)).toEqual({
      closed: "r1",
    });
  }
});

/** Still pending, so its cancel is still real. */
test("a delivery the pool will try again leaves its firing open, and retrying", () => {
  expect(
    firingOf(
      anAction("delivery-failed", {
        record: "r1",
        failure: { code: "unreachable", detail: "the vault is not mounted" },
      }),
      reading,
    ),
  ).toEqual({ retrying: "r1" });
});

test("an entry about no record touches no firing", () => {
  expect(firingOf(anAction("captured", {}), reading)).toBeUndefined();
  expect(
    firingOf(anAction("work-failed", { work: "mirror-write" }), reading),
  ).toBeUndefined();
});

/** A template made on another device, or since this shell read them, is not held yet. */
test("a landing from a template this shell does not hold names the destination", () => {
  const said = noticeOf(
    anAction("routed", {
      record: "r1",
      template: "t9",
      firedByTag: true,
      destination: "vault",
    }),
    { ...reading, templateOf: () => undefined },
  );

  expect(said?.what).toBe("routed");
  expect(said?.subject).toBe("Vault");
});

const arriving = {
  describe: (item: string) =>
    item === "known" ? "10:00: a thought" : undefined,
  about: (item: string) => `/items/${item}`,
  feed: "/feed",
};

test("nothing arrived is nothing said", () => {
  expect(
    arrivalOf({ actions: [anAction("routed", {})], arrived: [] }, arriving),
  ).toBeUndefined();
});

test("one capture from elsewhere is named, and leads to itself", () => {
  const said = arrivalOf(
    { actions: [anAction("captured", {})], arrived: ["known"] },
    { ...arriving, described: "10:00: a thought" },
  );

  expect(said).toEqual({
    what: "captured",
    about: "10:00: a thought",
    href: "/items/known",
    only: "arrived",
  });
});

test("a revision from elsewhere says so", () => {
  const said = arrivalOf(
    {
      actions: [anAction("revised", { revision: "known" })],
      arrived: ["known"],
    },
    arriving,
  );

  expect(said?.what).toBe("revised");
});

test("several arrivals are one notice, counted, leading to the feed", () => {
  const said = arrivalOf(
    {
      actions: [
        anAction("captured", {}),
        anAction("revised", { revision: "b" }),
        anAction("captured", {}),
      ],
      arrived: ["a", "b", "c"],
    },
    arriving,
  );

  expect(said).toEqual({ what: "3 captured", href: "/feed", only: "arrived" });
});

test("a capture whose copy did not come is still said, without its words", () => {
  const said = arrivalOf(
    { actions: [anAction("captured", {})], arrived: ["unknown"] },
    arriving,
  );

  expect(said).toEqual({
    what: "captured",
    href: "/items/unknown",
    only: "arrived",
  });
});

test("a firing carries the batch that fired it", () => {
  const opened = firingOf(
    { ...anAction("template-fired", fired), batch: "b1" },
    { about: (item) => `/items/${item}` },
  );

  expect(opened).toMatchObject({ opened: { record: "r1", batch: "b1" } });
});

test("an entry ends a record the way a batch counts it", () => {
  expect(endingOf(anAction("routed", fired))).toEqual({
    record: "r1",
    ending: "routed",
  });
  expect(endingOf(anAction("delivery-cancelled", fired))).toEqual({
    record: "r1",
    ending: "cancelled",
  });
  expect(endingOf(anAction("work-abandoned", fired))).toEqual({
    record: "r1",
    ending: "failed",
  });
  // Retried is not over, though it is still the record's.
  expect(
    endingOf(
      anAction("delivery-failed", {
        ...fired,
        failure: { code: "unreachable" },
      }),
    ),
  ).toEqual({ record: "r1" });
  expect(endingOf(anAction("template-fired", fired))).toBeUndefined();
  // A decision held for its window ends nothing.
  expect(
    endingOf(
      anAction("delivery-held", {
        ...fired,
        until: "2026-09-03T10:00:05.000Z",
      }),
    ),
  ).toBeUndefined();
});

const decision = {
  record: "r1",
  target: "destination",
  destination: "vault",
  capability: "create",
  until: "2026-09-03T10:00:05.000Z",
};

test("a decision held for its window is not a notice: it is in flight", () => {
  expect(
    noticeOf(anAction("delivery-held", decision), reading),
  ).toBeUndefined();
});

test("a decision made by hand opens a route in flight, named for its destination", () => {
  expect(firingOf(anAction("delivery-held", decision), reading)).toEqual({
    opened: {
      record: "r1",
      item: "one",
      name: "Vault",
      to: "Vault",
      href: "/log?item=one",
      until: Date.parse("2026-09-03T10:00:05.000Z"),
    },
  });
});

test("a decision from a template a person took is named for the template", () => {
  const said = firingOf(
    anAction("delivery-held", {
      ...decision,
      template: "t1",
      firedByTag: false,
    }),
    { ...reading, templateOf: () => "Research" },
  );

  expect(said).toMatchObject({ opened: { name: "Research" } });
});

test("the landing that follows a decision closes it", () => {
  const { until: _until, ...landed } = decision;

  expect(
    firingOf(anAction("routed", { ...landed, pointer: "a.md" }), reading),
  ).toEqual({ closed: "r1" });
});
