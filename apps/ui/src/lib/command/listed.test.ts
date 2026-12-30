import { describe, expect, it } from "vitest";

import { anItem } from "@notemap/client/testing";

import type { CommandId } from "./catalogue";
import type { Command, Subject } from "./command";
import {
  listed,
  narrowed,
  narrowedChoices,
  openingOn,
  type ListedGroup,
} from "./listed";

const run = () => undefined;
const capture = (id: string, text = "Buy a lamp"): Subject => ({
  kind: "capture",
  item: anItem(id, {
    createdAt: new Date(2026, 7, 19, 9, 5).toISOString(),
    payload: { type: "text", content: { text }, metadata: {}, assets: [] },
  }),
});
const on = capture("one");

const GO: readonly Command[] = [
  { id: "go-queue", href: "/" },
  { id: "go-log", href: "/log" },
  { id: "go-storage", href: "/settings/storage" },
];

const layer = (...commands: readonly Command[]) => [() => commands];

const list = (
  layers: readonly (() => readonly Command[])[],
  opening = openingOn(layers),
) => listed(layers, opening);

const ids = (groups: readonly ListedGroup[]) =>
  groups.map((group) => [
    group.key,
    ...group.rows.map((row) => row.command.id),
  ]);

describe("what is listed", () => {
  it("stands the subject's first, headed by it, then the others, the places last", () => {
    const layers = layer(...GO, { id: "filter", run }, { id: "copy", on, run });

    expect(ids(list(layers))).toEqual([
      ["subject", "copy"],
      ["commands", "filter", "go-queue", "go-log", "go-storage"],
    ]);
    expect(list(layers)[0]?.heading).toBe("08-19 09:05: Buy a lamp");
  });

  it("heads a batch by how many, and a named thing by its name", () => {
    const items = ["one", "two", "three"].map((id) => anItem(id));
    const batch: Subject = { kind: "batch", items };
    const named: Subject = { kind: "template", id: "t", name: "Todo" };

    expect(list(layer({ id: "tag", on: batch, run }))[0]?.heading).toBe(
      "3 selected",
    );
    expect(list(layer({ id: "check", on: named, run }))[0]?.heading).toBe(
      "Todo",
    );
  });

  it("lists a command on something else among the others, saying what it is on", () => {
    const record: Subject = { kind: "record", id: "r", name: "Vault" };
    const groups = list(
      layer(
        { id: "discard", on, run },
        { id: "cancel-route", on: record, run },
      ),
    );

    expect(ids(groups)).toEqual([
      ["subject", "discard"],
      ["commands", "cancel-route"],
    ]);
    expect(groups[1]?.rows[0]?.about).toBe("Vault");
  });

  it("lists one command per id, the top-most", () => {
    const under = { id: "commit", label: "Capture", run } as const;
    const over = { id: "commit", label: "Save", run } as const;
    const groups = list([() => [under], () => [over]]);

    expect(groups.flatMap((group) => group.rows)).toMatchObject([
      { label: "Save" },
    ]);
  });

  it("leaves out motions, the way back, itself, and one with nothing to pick", () => {
    const left: readonly CommandId[] = [
      "down",
      "up",
      "select",
      "mark",
      "mark-down",
      "mark-up",
      "back",
      "command-palette",
    ];
    const groups = list(
      layer(
        ...left.map((id) => ({ id, run })),
        { id: "theme", choices: [] },
        { id: "mark-all", run },
        { id: "previous", refusal: "the first", run },
        { id: "next", run },
      ),
    );

    expect(ids(groups)).toEqual([["commands", "mark-all", "next", "previous"]]);
  });

  it("lists one that is refused though there is nothing to pick, with why", () => {
    const groups = list(
      layer({ id: "take-back", on, refusal: "out of reach", choices: [] }),
    );
    expect(ids(groups)).toEqual([["subject", "take-back"]]);
  });

  it("says what a command belongs to, except under its subject and where that is nothing", () => {
    const groups = list(
      layer(
        { id: "discard", on, run },
        { id: "filter", run },
        { id: "tag", group: "New capture", run },
        { id: "notices", run },
        ...GO,
      ),
    );

    expect(groups.map((one) => one.rows.map((row) => row.said))).toEqual([
      ["Discard"],
      [
        "List: Filter",
        "New capture: Tag",
        "Notices",
        "Go to: Queue",
        "Go to: Log",
        "Go to: Settings → Storage",
      ],
    ]);
  });

  it("puts what is refused last in its group", () => {
    const groups = list(
      layer(
        { id: "manual", on, refusal: "already manual", run },
        { id: "copy", on, run },
      ),
    );
    expect(ids(groups)).toEqual([["subject", "copy", "manual"]]);
  });
});

it("puts what every page has after what is this one's own", () => {
  const layers = [
    ...layer({ id: "filter", run }),
    ...layer({ id: "notices", run }),
  ];
  expect(ids(list(layers))).toEqual([["commands", "filter", "notices"]]);
});

describe("the subject it was opened on", () => {
  it("takes its commands with it when the selection moves on", () => {
    let at = on;
    const layers = [
      () => [
        { id: "discard", on: at, run } as const,
        { id: "filter", run } as const,
      ],
    ];
    const opening = openingOn(layers);
    at = capture("two");

    expect(ids(listed(layers, opening))).toEqual([["commands", "filter"]]);
  });

  it("keeps them while the same capture changes", () => {
    let at = on;
    const layers = [() => [{ id: "discard", on: at, run } as const]];
    const opening = openingOn(layers);
    at = capture("one", "Buy two lamps");

    const [subject] = listed(layers, opening);
    expect(subject?.rows).toHaveLength(1);
    expect(subject?.heading).toContain("Buy a lamp");
  });

  it("takes a batch's when what is marked changes, and not when its order does", () => {
    const [one, two, three] = ["one", "two", "three"].map((id) => anItem(id));
    let items = [one!, two!];
    const layers = [
      () => [{ id: "tag", on: { kind: "batch", items }, run } as const],
    ];
    const opening = openingOn(layers);

    items = [two!, one!];
    expect(listed(layers, opening)).toHaveLength(1);
    items = [one!, two!, three!];
    expect(listed(layers, opening)).toEqual([]);
  });

  it("offers nothing on a capture where it was opened on none", () => {
    let commands: readonly Command[] = [{ id: "filter", run }];
    const layers = [() => commands];
    const opening = openingOn(layers);
    commands = [{ id: "discard", on, run }];

    expect(listed(layers, opening)).toEqual([]);
  });
});

describe("typing", () => {
  const groups = list(
    layer(
      { id: "discard", on, run },
      { id: "tag", on, run },
      { id: "filter", run },
      ...GO,
    ),
  );

  it("orders whole groups by their closest match, a weak one on the subject after an exact one", () => {
    const weak = list(
      layer({ id: "follow", label: "Follow on again", on, run }, ...GO),
    );
    expect(ids(narrowed(weak, "log"))).toEqual([
      ["commands", "go-log"],
      ["subject", "follow"],
    ]);
  });

  it("orders within a group by how close each is, and drops a group with none", () => {
    expect(ids(narrowed(groups, "tag"))).toEqual([
      ["subject", "tag"],
      ["commands", "go-storage"],
    ]);
    expect(ids(narrowed(groups, "filter"))).toEqual([["commands", "filter"]]);
  });

  it("keeps the order it had until something is typed", () => {
    expect(narrowed(groups, "")).toEqual(groups);
  });

  it("finds a command by what it belongs to as well as its name", () => {
    expect(ids(narrowed(groups, "go to log"))).toEqual([
      ["commands", "go-log"],
    ]);
    expect(ids(narrowed(groups, "list fil"))).toEqual([["commands", "filter"]]);
  });

  it("puts the closest match that can be taken first, a refused one never standing for its group", () => {
    const some = list(
      layer(
        { id: "discard", on, refusal: "already discarded", run },
        { id: "tag", label: "Do it so", on, run },
        { id: "filter", label: "Undiscard", run },
      ),
    );
    expect(ids(narrowed(some, "dis"))).toEqual([
      ["commands", "filter"],
      ["subject", "tag", "discard"],
    ]);
  });

  it("puts a group with nothing to take after one that has something", () => {
    const some = list(
      layer({ id: "order", on, refusal: "being read", run }, ...GO),
    );
    expect(ids(narrowed(some, "or"))).toEqual([
      ["commands", "go-storage"],
      ["subject", "order"],
    ]);
    expect(narrowed(some, " ")).toEqual(some);
  });

  it("narrows choices alike, the refused ones last", () => {
    const choices = [
      { key: "a", label: "Reading list", refusal: "being sent", run },
      { key: "b", label: "Bread", said: "made 2026-08-01", run },
      { key: "c", label: "Phone", run },
    ];
    const keys = (typing: string) =>
      narrowedChoices(choices, typing).map((one) => one.key);

    expect(keys("read")).toEqual(["b", "a"]);
    expect(keys("2026")).toEqual(["b"]);
    expect(keys("")).toEqual(["b", "c", "a"]);
  });
});
